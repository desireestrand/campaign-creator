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
  updateAdStatus,
  type NewAdPublication,
} from "@/database/publications";
import {
  getSelectedMetaAdAccount,
  getSocialAccount,
  toPublicationView,
} from "@/database/socialAccounts";
import { getTenantAdSettings } from "@/database/tenants";
import { decryptSecret } from "@/lib/ai/secrets";
import { AppError, badRequest, notFound } from "@/utils/error";
import { toPublicationStatus, type AdToggle } from "./adStatus";
import type { PublicationView } from "./channels";
import { GRAPH_VERSION } from "./config";
import { campaignJpeg } from "./images";
import { graphRequest } from "./meta";

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface MetaAdsOptions {
  textVariants: Variant[];
  /** Undefined: every image the campaign has. */
  imageVariants?: Variant[];
  deliveryMode: AdDeliveryMode;
  /** Whole units of the ad account's currency; sent to Meta, not stored. */
  dailyBudget: number;
  scheduledFor: Date | null;
  endsAt: Date | null;
}

export interface Permutation {
  text: Variant;
  image: Variant;
}

/** Cartesian product of the selected variants: up to A+A, A+B, B+A, B+B. */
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

// Meta only accepts its own CTA enum; map the generated Swedish label to the nearest one.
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

/**
 * ALTERNATING: each permutation gets its own ad set that only runs in a
 * 24/n-hour window, rotated one slot per weekday so no variant is stuck with
 * the night hours.
 */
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

async function publishLive(
  tenantId: string,
  account: AdAccount,
  campaign: AdCampaign,
  combos: Permutation[],
  options: MetaAdsOptions,
  adTestId: string,
): Promise<NewAdPublication[]> {
  const token = decryptSecret(account.accessTokenEncrypted);
  if (!token) {
    throw new AppError(
      401,
      "SOCIAL_TOKEN_MISSING",
      "Kopplingen saknar behörighet. Anslut Meta igen under Inställningar.",
    );
  }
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

  // Nothing spends by default: the campaign and every ad start PAUSED. Spend
  // begins only once the campaign is started (setAdTestCampaignStatus) and at
  // least one ad is activated (setAdPublicationStatus). Ad sets are ACTIVE.
  const metaCampaign = await post(`${act}/campaigns`, {
    name: campaign.title,
    objective: "OUTCOME_TRAFFIC",
    status: "PAUSED",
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
      // EU Digital Services Act: required for ad sets that reach the EU.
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
        status: "PAUSED",
      });
      rows.push({
        campaignId: campaign.id,
        demo: false,
        status: "PAUSED",
        accountName: account.name,
        externalId: ad.id,
        adSetId: adSetIds[index],
        adTestId,
        metaCampaignId: metaCampaign.id,
        metaCampaignStatus: "PAUSED",
        effectiveStatus: "PAUSED",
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
    // Don't leave a half-built campaign behind in the ad account.
    await post(metaCampaign.id, { status: "DELETED" }).catch(() => null);
    throw error;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Creates one ad per text × image permutation and one Publication row per ad. */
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
  // Validate links before anything is created at Meta.
  for (const combo of combos) linkFor(campaign, combo.text);
  const adTestId = randomUUID();

  const sandboxId = process.env.META_SANDBOX_AD_ACCOUNT_ID?.trim();
  const isSandbox =
    Boolean(sandboxId) &&
    account.adAccountId === (sandboxId!.startsWith("act_") ? sandboxId : `act_${sandboxId}`);

  if (account.demo || isSandbox) {
    await sleep(900);
    const adSetId =
      options.deliveryMode === "SIMULTANEOUS"
        ? `demo-adset-${randomUUID()}`
        : null;
    const rows = await createAdPublications(
      combos.map((combo) => ({
        campaignId,
        demo: true,
        status: "PUBLISHED",
        accountName: account.name,
        externalId: `demo-ad-${randomUUID()}`,
        adSetId: adSetId ?? `demo-adset-${randomUUID()}`,
        adTestId,
        // Demo ads spend nothing, have no Meta campaign and deliver right away.
        metaCampaignId: null,
        metaCampaignStatus: null,
        effectiveStatus: "ACTIVE",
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

  try {
    const rows = await publishLive(
      tenantId,
      account,
      campaign,
      combos,
      options,
      adTestId,
    );
    return (await createAdPublications(rows)).map(toPublicationView);
  } catch (error) {
    if (error instanceof AppError && error.code !== "META_API_ERROR")
      throw error;
    console.error("[publish] META_ADS failed:", error);
    const failed = await createFailedAdPublication({
      campaignId,
      demo: false,
      accountName: account.name,
      deliveryMode: options.deliveryMode,
      error:
        error instanceof AppError
          ? error.message
          : "Publiceringen misslyckades",
    });
    return [toPublicationView(failed)];
  }
}

// ---------------------------------------------------------------- status

/** Graph fields for MetaAdStatus. */
export const AD_STATUS_FIELDS = "status,effective_status,campaign{status}";

/** An ad's own status, Meta's computed effective_status and its campaign's status. */
export interface MetaAdStatus {
  status: string;
  effective_status?: string;
  campaign?: { status?: string };
}

export function fromMetaAdStatus(s: MetaAdStatus) {
  return {
    status: toPublicationStatus(s.status),
    effectiveStatus: s.effective_status ?? null,
    // Undefined keeps the stored value if Meta left the campaign out.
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
 * Current status of one ad, or null if Meta can't be read. Used after a
 * status change that already succeeded at Meta, so a failed read must not
 * fail the request; the next insights sync corrects anything missed.
 */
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

/**
 * Turns one permutation's ad on or off (e.g. pausing a losing variant). Its ad
 * set and the other permutations are unaffected; a paused ad stays off even
 * when the campaign is started. The publication and its stats are kept.
 */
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

/**
 * Starts or pauses the Meta campaign behind one A/B test. Starting it is what
 * makes the ads spend; ads paused individually stay off.
 */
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

  // The ads' effective_status follows the campaign; read it back rather than guess.
  // A test has at most four ads, so one request each is fine.
  const updated = await Promise.all(
    publications.map(async (p) => {
      const current = p.externalId ? await readAdStatus(p.externalId, token) : null;
      return updateAdStatus(p, {
        ...(current
          ? fromMetaAdStatus(current)
          : { status: p.status, effectiveStatus: p.effectiveStatus }),
        // The POST succeeded, so this is the campaign's status even if the read-back omits it.
        metaCampaignStatus: current?.campaign?.status ?? status,
      });
    }),
  );
  return updated.map(toPublicationView);
}
