import "server-only";
import { randomUUID } from "node:crypto";
import type { AdDeliveryMode, Variant } from "@prisma/client";
import {
  createAdPublications,
  createFailedAdPublication,
  getAdTestPublications,
  getCampaignForAds,
  getMetaAdsTokenEncrypted,
  getPublicationForTenant,
  getRunningMetaCampaignIds,
  hasRunningAds,
  markMetaCampaignPaused,
  updateAdStatus,
  type NewAdPublication,
} from "@/database/publications";
import { withLock } from "@/lib/rateLimit";
import {
  getSelectedMetaAdAccount,
  getSocialAccount,
  toPublicationView,
} from "@/database/socialAccounts";
import { getTenantAdSettings } from "@/database/tenants";
import { decryptSecret } from "@/lib/ai/secrets";
import { AppError, badRequest, conflict, notFound } from "@/utils/error";
import { toPublicationStatus, type AdToggle } from "./adStatus";
import type { PublicationView } from "./channels";
import { GRAPH_VERSION } from "./config";
import { campaignJpeg } from "./images";
import { graphRequest } from "./meta";

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
const DAY_MS = 24 * 60 * 60 * 1000;

interface MetaAdsOptions {
  /** Whether the campaign and its ads start running right away or wait paused. */
  status: AdToggle;
  textVariants: Variant[];
  imageVariants?: Variant[];
  deliveryMode: AdDeliveryMode;
  dailyBudget: number;
  scheduledFor: Date | null;
  endsAt: Date | null;
}

interface Permutation {
  text: Variant;
  image: Variant;
}

export function permutations(
  texts: Variant[],
  images: Variant[],
): Permutation[] {
  const unique = (v: Variant[]) => [...new Set(v)].sort();
  return unique(texts).flatMap((text) =>
    unique(images).map((image) => ({ text, image })),
  );
}

const permutationName = (title: string, p: Permutation) =>
  `${title} · Text ${p.text} × Bild ${p.image}`;

function withProtocol(url: string) {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

const CTA_TYPES: [RegExp, string][] = [
  [/köp|handla|shoppa/i, "SHOP_NOW"],
  [/beställ/i, "ORDER_NOW"],
  [/registrera|anmäl|gå med|bli medlem/i, "SIGN_UP"],
  [/ladda ner/i, "DOWNLOAD"],
  [/kontakt|hör av/i, "CONTACT_US"],
  [/boka/i, "BOOK_TRAVEL"],
];

function ctaType(label: string | null) {
  return CTA_TYPES.find(([re]) => label && re.test(label))?.[1] ?? "LEARN_MORE";
}

function alternatingSchedule(index: number, count: number) {
  const slotMinutes = (24 * 60) / count;
  return Array.from({ length: 7 }, (_, day) => {
    const slot = (index + day) % count;
    return {
      start_minute: slot * slotMinutes,
      end_minute: (slot + 1) * slotMinutes,
      days: [day],
    };
  });
}

type AdCampaign = NonNullable<Awaited<ReturnType<typeof getCampaignForAds>>>;
type AdAccount = NonNullable<
  Awaited<ReturnType<typeof getSelectedMetaAdAccount>>
>;

async function loadInputs(
  tenantId: string,
  campaignId: string,
  options: MetaAdsOptions,
) {
  const account = await getSelectedMetaAdAccount(tenantId);
  if (!account) {
    throw badRequest(
      "Inget annonskonto är valt. Anslut Meta och välj annonskonto under Inställningar.",
      "SOCIAL_ACCOUNT_MISSING",
    );
  }
  if (!account.active)
    throw badRequest("Annonskontot är inte aktivt hos Meta.");
  // Budgets are sent to Meta in öre (×100), which is only right for two-decimal currencies.
  if (account.currency !== "SEK") {
    throw badRequest(
      `Annonskontot använder ${account.currency}. Flöda stöder bara annonskonton i SEK.`,
      "UNSUPPORTED_CURRENCY",
    );
  }

  const campaign = await getCampaignForAds(tenantId, campaignId);
  if (!campaign) throw notFound("Kampanjen hittades inte");

  const images: Variant[] =
    options.imageVariants ?? (campaign.imageUrlB ? ["A", "B"] : ["A"]);
  const combos = permutations(options.textVariants, images);
  for (const variant of new Set(combos.map((c) => c.text))) {
    if (!campaign.posts.some((p) => p.variant === variant)) {
      throw badRequest(`Annonstext ${variant} saknas`);
    }
  }
  for (const variant of new Set(combos.map((c) => c.image))) {
    if (!(variant === "A" ? campaign.imageUrl : campaign.imageUrlB)) {
      throw badRequest(
        `Bild ${variant} saknas. Skapa bilden innan du publicerar.`,
      );
    }
  }
  if (options.deliveryMode === "ALTERNATING" && !options.endsAt) {
    throw badRequest("Växlande leverans kräver ett slutdatum");
  }
  return { account, campaign, combos };
}

function linkFor(campaign: AdCampaign, text: Variant) {
  const post = campaign.posts.find((p) => p.variant === text);
  const link = post?.link || campaign.ctaLink || campaign.tenant.website;
  if (!link) {
    throw badRequest(
      "Annonsen behöver en länk. Lägg till en länk i kampanjen eller en webbplats i profilen.",
    );
  }
  return withProtocol(link);
}

type Cleanup = "deleted" | "paused" | "failed";

/** Removes a Meta campaign (and with it its ad sets and ads); pauses it if deleting fails. */
async function removeMetaCampaign(metaCampaignId: string, token: string): Promise<Cleanup> {
  const setStatus = (status: "DELETED" | "PAUSED") =>
    graphRequest<{ success: boolean }>(`${GRAPH}/${metaCampaignId}`, {
      method: "POST",
      params: { status, access_token: token },
    });
  try {
    await setStatus("DELETED");
    return "deleted";
  } catch (error) {
    console.error(`[metaAds] deleting campaign ${metaCampaignId} failed:`, error);
  }
  try {
    await setStatus("PAUSED");
    return "paused";
  } catch (error) {
    console.error(`[metaAds] pausing campaign ${metaCampaignId} failed:`, error);
    return "failed";
  }
}

function cleanupNote(cleanup: Cleanup, title: string) {
  switch (cleanup) {
    case "deleted":
      return "";
    case "paused":
      return ` Kampanjen "${title}" kunde inte tas bort hos Meta men har pausats. Ta bort den i Ads Manager.`;
    case "failed":
      return ` Kampanjen "${title}" kunde varken tas bort eller pausas hos Meta. Stoppa den i Ads Manager direkt.`;
  }
}

/** A failed publish whose Meta campaign may still exist, so the failed row keeps its id. */
class AdPublishError extends AppError {
  readonly metaCampaignId: string | null;

  constructor(message: string, metaCampaignId: string | null) {
    super(502, "META_API_ERROR", message);
    this.metaCampaignId = metaCampaignId;
  }
}

async function publishLive(
  tenantId: string,
  token: string,
  account: AdAccount,
  campaign: AdCampaign,
  combos: Permutation[],
  options: MetaAdsOptions,
  adTestId: string,
): Promise<NewAdPublication[]> {
  const [page, instagram, settings] = await Promise.all([
    getSocialAccount(tenantId, "FACEBOOK"),
    getSocialAccount(tenantId, "INSTAGRAM"),
    getTenantAdSettings(tenantId),
  ]);
  if (!page || page.demo) {
    throw badRequest("Annonser kräver en ansluten Facebook-sida.");
  }

  const beneficiary = settings.beneficiary ?? page.name;
  const act = account.adAccountId;
  const post = (path: string, params: Record<string, string>) =>
    graphRequest<{ id: string }>(`${GRAPH}/${path}`, {
      method: "POST",
      params: { ...params, access_token: token },
    });

  const imageHashes = new Map<Variant, string>();
  for (const variant of new Set(combos.map((c) => c.image))) {
    const url = variant === "A" ? campaign.imageUrl : campaign.imageUrlB;
    const jpeg = await campaignJpeg(url!);
    const res = await graphRequest<{
      images: Record<string, { hash: string }>;
    }>(`${GRAPH}/${act}/adimages`, {
      method: "POST",
      params: { bytes: jpeg.toString("base64"), access_token: token },
    });
    const hash = Object.values(res.images)[0]?.hash;
    if (!hash)
      throw new AppError(502, "META_API_ERROR", "Meta returnerade ingen bild");
    imageHashes.set(variant, hash);
  }

  const metaCampaign = await post(`${act}/campaigns`, {
    name: campaign.title,
    objective: "OUTCOME_TRAFFIC",
    status: options.status,
    special_ad_categories: "[]",
    is_adset_budget_sharing_enabled: "false",
  });

  try {
    const start =
      options.scheduledFor && options.scheduledFor > new Date()
        ? options.scheduledFor
        : null;
    const adSetBase = {
      campaign_id: metaCampaign.id,
      billing_event: "IMPRESSIONS",
      optimization_goal: "LINK_CLICKS",
      destination_type: "WEBSITE",
      bid_strategy: "LOWEST_COST_WITHOUT_CAP",
      targeting: JSON.stringify({
        geo_locations: { countries: settings.countries },
        age_min: settings.ageMin,
        targeting_automation: { advantage_audience: 0 },
      }),
      dsa_beneficiary: beneficiary,
      dsa_payor: settings.payor ?? beneficiary,
      status: "ACTIVE",
      ...(start && { start_time: start.toISOString() }),
      ...(options.endsAt && { end_time: options.endsAt.toISOString() }),
    };
    const budgetMinor = Math.round(options.dailyBudget * 100);

    let adSetIds: string[];
    if (options.deliveryMode === "SIMULTANEOUS") {
      const adSet = await post(`${act}/adsets`, {
        ...adSetBase,
        name: `${campaign.title} · A/B-test`,
        daily_budget: String(budgetMinor),
      });
      adSetIds = combos.map(() => adSet.id);
    } else {
      const days = Math.max(
        1,
        Math.ceil(
          (options.endsAt!.getTime() - (start ?? new Date()).getTime()) /
            DAY_MS,
        ),
      );
      const lifetime = Math.round((budgetMinor * days) / combos.length);
      adSetIds = [];
      for (const [index, combo] of combos.entries()) {
        const adSet = await post(`${act}/adsets`, {
          ...adSetBase,
          name: permutationName(campaign.title, combo),
          lifetime_budget: String(lifetime),
          pacing_type: JSON.stringify(["day_parting"]),
          adset_schedule: JSON.stringify(
            alternatingSchedule(index, combos.length),
          ),
        });
        adSetIds.push(adSet.id);
      }
    }

    const rows: NewAdPublication[] = [];
    for (const [index, combo] of combos.entries()) {
      const text = campaign.posts.find((p) => p.variant === combo.text)!;
      const link = linkFor(campaign, combo.text);
      const creative = await post(`${act}/adcreatives`, {
        name: permutationName(campaign.title, combo),
        object_story_spec: JSON.stringify({
          page_id: page.externalId,
          ...(instagram &&
            !instagram.demo && { instagram_user_id: instagram.externalId }),
          link_data: {
            link,
            message: text.bodyText,
            name: text.headline ?? undefined,
            description: text.description ?? undefined,
            image_hash: imageHashes.get(combo.image),
            call_to_action: { type: ctaType(text.cta), value: { link } },
          },
        }),
      });
      const ad = await post(`${act}/ads`, {
        name: permutationName(campaign.title, combo),
        adset_id: adSetIds[index],
        creative: JSON.stringify({ creative_id: creative.id }),
        status: options.status,
      });
      rows.push({
        campaignId: campaign.id,
        demo: false,
        status: toPublicationStatus(options.status),
        accountName: account.name,
        accountExternalId: account.adAccountId,
        externalId: ad.id,
        adSetId: adSetIds[index],
        adTestId,
        metaCampaignId: metaCampaign.id,
        metaCampaignStatus: options.status,
        effectiveStatus: options.status,
        permalink: `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${act.replace(/^act_/, "")}&selected_ad_ids=${ad.id}`,
        textVariant: combo.text,
        imageVariant: combo.image,
        deliveryMode: options.deliveryMode,
        scheduledFor: options.scheduledFor,
        endsAt: options.endsAt,
      });
    }
    return rows;
  } catch (error) {
    const cleanup = await removeMetaCampaign(metaCampaign.id, token);
    if (cleanup === "deleted") throw error;
    const reason = error instanceof AppError ? error.message : "Publiceringen misslyckades.";
    throw new AdPublishError(
      `${reason}${cleanupNote(cleanup, campaign.title)}`,
      metaCampaign.id,
    );
  }
}

// DEMO: fake network delay for simulated ads.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function publishMetaAds(
  tenantId: string,
  campaignId: string,
  options: MetaAdsOptions,
): Promise<PublicationView[]> {
  const { account, campaign, combos } = await loadInputs(
    tenantId,
    campaignId,
    options,
  );
  for (const combo of combos) linkFor(campaign, combo.text);

  // One publish per campaign at a time, so a double click or second tab can't pay twice.
  return withLock(
    `ads-publish:${campaignId}`,
    "Annonserna publiceras redan. Vänta tills publiceringen är klar.",
    async () => {
      if (await hasRunningAds(tenantId, campaignId)) {
        throw conflict(
          "Kampanjen har redan aktiva annonser hos Meta. Pausa det pågående A/B-testet under Resultat → A/B-tester innan du publicerar ett nytt.",
          "ADS_RUNNING",
        );
      }
      return publishAdTest(tenantId, account, campaign, combos, options);
    },
  );
}

async function publishAdTest(
  tenantId: string,
  account: AdAccount,
  campaign: AdCampaign,
  combos: Permutation[],
  options: MetaAdsOptions,
): Promise<PublicationView[]> {
  const campaignId = campaign.id;
  const adTestId = randomUUID();

  // DEMO: demo ad accounts never call Meta. The ads are simulated with
  // placeholder ids (demo: true) after a fake delay.
  if (account.demo) {
    await sleep(900);
    const adSetId =
      options.deliveryMode === "SIMULTANEOUS"
        ? `demo-adset-${randomUUID()}`
        : null;
    const rows = await createAdPublications(
      combos.map((combo) => ({
        campaignId,
        demo: true,
        status: toPublicationStatus(options.status),
        accountName: account.name,
        accountExternalId: account.adAccountId,
        externalId: `demo-ad-${randomUUID()}`,
        adSetId: adSetId ?? `demo-adset-${randomUUID()}`,
        adTestId,
        metaCampaignId: null,
        metaCampaignStatus: null,
        effectiveStatus: options.status,
        permalink: null,
        textVariant: combo.text,
        imageVariant: combo.image,
        deliveryMode: options.deliveryMode,
        scheduledFor: options.scheduledFor,
        endsAt: options.endsAt,
      })),
    );
    return rows.map(toPublicationView);
  }

  const token = decryptSecret(account.accessTokenEncrypted);
  if (!token) {
    throw new AppError(
      401,
      "SOCIAL_TOKEN_MISSING",
      "Kopplingen saknar behörighet. Anslut Meta igen under Inställningar.",
    );
  }

  let rows: NewAdPublication[];
  try {
    rows = await publishLive(
      tenantId,
      token,
      account,
      campaign,
      combos,
      options,
      adTestId,
    );
  } catch (error) {
    if (error instanceof AppError && error.code !== "META_API_ERROR")
      throw error;
    console.error("[publish] META_ADS failed:", error);
    const failed = await createFailedAdPublication({
      campaignId,
      demo: false,
      accountName: account.name,
      accountExternalId: account.adAccountId,
      deliveryMode: options.deliveryMode,
      metaCampaignId: error instanceof AdPublishError ? error.metaCampaignId : null,
      error:
        error instanceof AppError
          ? error.message
          : "Publiceringen misslyckades",
    });
    return [toPublicationView(failed)];
  }

  try {
    return (await createAdPublications(rows)).map(toPublicationView);
  } catch (error) {
    // The ads exist at Meta but Flöda couldn't record them: don't leave them running untracked.
    console.error("[publish] saving META_ADS publications failed:", error);
    const metaCampaignId = rows[0]?.metaCampaignId;
    const cleanup = metaCampaignId
      ? await removeMetaCampaign(metaCampaignId, token)
      : "failed";
    throw new AppError(
      500,
      "AD_SAVE_FAILED",
      `Annonserna kunde inte sparas i Flöda.${
        cleanup === "deleted"
          ? " De har tagits bort hos Meta, så inget debiteras. Försök igen."
          : cleanupNote(cleanup, campaign.title)
      }`,
    );
  }
}

export const AD_STATUS_FIELDS = "status,effective_status,campaign{status}";

export interface MetaAdStatus {
  status: string;
  effective_status?: string;
  campaign?: { status?: string };
}

export function fromMetaAdStatus(s: MetaAdStatus) {
  return {
    status: toPublicationStatus(s.status),
    effectiveStatus: s.effective_status ?? null,
    metaCampaignStatus: s.campaign?.status,
  };
}

async function metaAdsToken(tenantId: string) {
  const token = decryptSecret(await getMetaAdsTokenEncrypted(tenantId));
  if (!token) {
    throw new AppError(
      401,
      "SOCIAL_TOKEN_MISSING",
      "Kopplingen saknar behörighet. Anslut Meta igen under Inställningar.",
    );
  }
  return token;
}

/**
 * Pauses every Meta campaign in the workspace that can still spend. Used before
 * disconnecting Meta, after which Flöda can no longer control the ads.
 */
export async function pauseRunningAdCampaigns(tenantId: string) {
  const ids = await getRunningMetaCampaignIds(tenantId);
  if (!ids.length) return;
  const token = decryptSecret(await getMetaAdsTokenEncrypted(tenantId));
  const results = await Promise.allSettled(
    ids.map(async (id) => {
      if (!token) throw new Error("No Meta Ads token");
      await graphRequest<{ success: boolean }>(`${GRAPH}/${id}`, {
        method: "POST",
        params: { status: "PAUSED", access_token: token },
      });
      await markMetaCampaignPaused(tenantId, id);
    }),
  );
  const failed = results.filter((r) => r.status === "rejected");
  if (failed.length) {
    for (const r of failed) console.error("[metaAds] pausing before disconnect failed:", r.reason);
    throw conflict(
      `${failed.length} annonskampanj${failed.length === 1 ? "" : "er"} kunde inte pausas hos Meta, så Meta har inte kopplats från. Pausa dem i Ads Manager och försök igen.`,
      "ADS_STILL_RUNNING",
    );
  }
}

async function readAdStatus(adId: string, token: string) {
  try {
    return await graphRequest<MetaAdStatus>(`${GRAPH}/${adId}`, {
      params: { fields: AD_STATUS_FIELDS, access_token: token },
    });
  } catch (error) {
    console.error(`[metaAds] status of ad ${adId} failed:`, error);
    return null;
  }
}

export async function setAdPublicationStatus(
  tenantId: string,
  publicationId: string,
  status: AdToggle,
): Promise<PublicationView> {
  const publication = await getPublicationForTenant(tenantId, publicationId);
  if (!publication) throw notFound("Annonsen hittades inte");
  if (publication.platform !== "META_ADS") {
    throw badRequest("Endast annonser kan pausas och aktiveras");
  }
  if (publication.status !== "PUBLISHED" && publication.status !== "PAUSED") {
    throw badRequest("Annonsen är inte publicerad");
  }

  // DEMO: simulated ad, so only update the status locally.
  if (publication.demo) {
    const updated = await updateAdStatus(publication, {
      status: toPublicationStatus(status),
      effectiveStatus: status,
    });
    return toPublicationView(updated);
  }

  const token = await metaAdsToken(tenantId);
  const adId = publication.externalId!;
  await graphRequest<{ success: boolean }>(`${GRAPH}/${adId}`, {
    method: "POST",
    params: { status, access_token: token },
  });
  const current = await readAdStatus(adId, token);
  const updated = await updateAdStatus(
    publication,
    current
      ? fromMetaAdStatus(current)
      : {
          status: toPublicationStatus(status),
          effectiveStatus:
            status === "ACTIVE" && publication.metaCampaignStatus === "PAUSED"
              ? "CAMPAIGN_PAUSED"
              : status,
        },
  );
  return toPublicationView(updated);
}

export async function setAdTestCampaignStatus(
  tenantId: string,
  campaignId: string,
  adTestId: string,
  status: AdToggle,
): Promise<PublicationView[]> {
  const publications = await getAdTestPublications(tenantId, campaignId, adTestId);
  if (!publications.length) throw notFound("A/B-testet hittades inte");
  const metaCampaignId = publications.find((p) => p.metaCampaignId)?.metaCampaignId;
  if (!metaCampaignId) {
    throw badRequest("A/B-testet har ingen kampanj hos Meta");
  }

  const token = await metaAdsToken(tenantId);
  await graphRequest<{ success: boolean }>(`${GRAPH}/${metaCampaignId}`, {
    method: "POST",
    params: { status, access_token: token },
  });

  const updated = await Promise.all(
    publications.map(async (p) => {
      const current = p.externalId ? await readAdStatus(p.externalId, token) : null;
      return updateAdStatus(p, {
        ...(current
          ? fromMetaAdStatus(current)
          : { status: p.status, effectiveStatus: p.effectiveStatus }),
        metaCampaignStatus: current?.campaign?.status ?? status,
      });
    }),
  );
  return updated.map(toPublicationView);
}
