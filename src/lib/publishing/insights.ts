import "server-only";
import type { Platform } from "@prisma/client";
import {
  createPublicationStats,
  getConnectedAdAccountIds,
  getMetaAdsTokenEncrypted,
  getPublicationsForInsights,
  updateAdStatus,
  type PublicationWithLatestStat,
  type StatValues,
} from "@/database/publications";
import { getSocialAccount, toPublicationView } from "@/database/socialAccounts";
import { decryptSecret } from "@/lib/ai/secrets";
import { isOrganicPlatform, type OrganicPlatform } from "./channels";
import { GRAPH_VERSION } from "./config";
import type { PublicationInsightView } from "./insightsSummary";
import { graphRequest, isMetaObjectMissing } from "./meta";
import { AD_STATUS_FIELDS, fromMetaAdStatus, type MetaAdStatus } from "./metaAds";
import { accessToken } from "./publish";
import { THREADS_API } from "./threads";

const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
const HOUR_MS = 60 * 60 * 1000;
const MIN_SYNC_INTERVAL_MS = 15 * 60 * 1000;
const AFTER_END_MS = 3 * 24 * HOUR_MS;
const CONCURRENCY = 5;

type Metrics = Omit<StatValues, "ctr">;

const ZERO: Metrics = {
  views: 0,
  impressions: 0,
  reach: 0,
  likes: 0,
  comments: 0,
  shares: 0,
  saves: 0,
  clicks: 0,
  conversions: 0,
};

const num = (v: string | number | undefined) => Number(v ?? 0) || 0;

type SyncResult = {
  metrics: Metrics;
  adStatus?: MetaAdStatus | null;
};

async function adMetrics(adId: string, token: string): Promise<SyncResult> {
  const [insightsRes, adStatus] = await Promise.all([
    graphRequest<{
      data: {
        impressions?: string;
        reach?: string;
        inline_link_clicks?: string;
        actions?: { action_type: string; value: string }[];
      }[];
    }>(`${GRAPH}/${adId}/insights`, {
      params: {
        fields: "impressions,reach,inline_link_clicks,actions",
        date_preset: "maximum",
        access_token: token,
      },
    }),
    graphRequest<MetaAdStatus>(`${GRAPH}/${adId}`, {
      params: { fields: AD_STATUS_FIELDS, access_token: token },
    }).catch((error: unknown) => {
      console.error(`[insights] status of ad ${adId} failed:`, error);
      return null;
    }),
  ]);

  const row = insightsRes.data[0];
  if (!row) return { metrics: ZERO, adStatus };

  const action = (...types: string[]) =>
    (row.actions ?? [])
      .filter((a) => types.includes(a.action_type))
      .reduce((sum, a) => sum + num(a.value), 0);
  const impressions = num(row.impressions);

  return {
    adStatus,
    metrics: {
      views: impressions,
      impressions,
      reach: num(row.reach),
      likes: action("post_reaction"),
      comments: action("comment"),
      shares: action("post"),
      saves: action("onsite_conversion.post_save"),
      clicks: num(row.inline_link_clicks),
      conversions: action("lead", "purchase", "complete_registration"),
    },
  };
}

type InsightsResponse = {
  data: { name: string; values?: { value: number }[]; total_value?: { value: number } }[];
};

function metricMap(res: InsightsResponse) {
  return Object.fromEntries(
    res.data.map((m) => [m.name, num(m.total_value?.value ?? m.values?.[0]?.value)]),
  );
}

async function instagramMetrics(mediaId: string, token: string): Promise<Metrics> {
  const res = await graphRequest<{ like_count?: number; comments_count?: number }>(
    `${GRAPH}/${mediaId}`,
    { params: { fields: "like_count,comments_count", access_token: token } },
  );
  return {
    ...ZERO,
    likes: num(res.like_count),
    comments: num(res.comments_count),
  };
}

async function facebookMetrics(postId: string, token: string): Promise<Metrics> {
  const res = await graphRequest<{
    reactions?: { summary?: { total_count?: number } };
    comments?: { summary?: { total_count?: number } };
    shares?: { count?: number };
  }>(`${GRAPH}/${postId}`, {
    params: {
      fields:
        "reactions.summary(total_count).limit(0),comments.summary(total_count).limit(0),shares",
      access_token: token,
    },
  });
  return {
    ...ZERO,
    likes: num(res.reactions?.summary?.total_count),
    comments: num(res.comments?.summary?.total_count),
    shares: num(res.shares?.count),
  };
}

async function threadsMetrics(mediaId: string, token: string): Promise<Metrics> {
  const m = metricMap(
    await graphRequest<InsightsResponse>(`${THREADS_API}/${mediaId}/insights`, {
      params: { metric: "views,likes,replies,reposts,quotes,shares", access_token: token },
    }),
  );
  return {
    ...ZERO,
    views: m.views ?? 0,
    impressions: m.views ?? 0,
    likes: m.likes ?? 0,
    comments: m.replies ?? 0,
    shares: (m.reposts ?? 0) + (m.quotes ?? 0) + (m.shares ?? 0),
  };
}

// DEMO: seeded random numbers for demoMetrics, so demo stats stay stable between syncs.
function seeded(...parts: string[]) {
  let h = 0x811c9dc5;
  for (const ch of parts.join("|")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0) / 0xffffffff;
}

// DEMO: made-up stats that grow over time, for publications on demo accounts.
function demoMetrics(p: PublicationWithLatestStat, now = new Date()): Metrics {
  const start = (p.scheduledFor ?? p.createdAt).getTime();
  const end = Math.min(
    now.getTime(),
    p.pausedAt?.getTime() ?? Infinity,
    p.unpublishedAt?.getTime() ?? Infinity,
    p.endsAt?.getTime() ?? Infinity,
  );
  const hours = Math.max(0, (end - start) / HOUR_MS);

  if (p.platform === "META_ADS") {
    const text = p.textVariant ?? "A";
    const image = p.imageVariant ?? "A";
    const impressions = Math.round(hours * (90 + 90 * seeded(p.id, "rate")));
    const ctr =
      0.6 +
      0.8 * seeded(p.campaignId, "text", text) +
      0.6 * seeded(p.campaignId, "image", image) +
      0.2 * seeded(p.id, "ctr");
    const clicks = Math.round((impressions * ctr) / 100);
    return {
      views: impressions,
      impressions,
      reach: Math.round(impressions * 0.72),
      likes: Math.round(impressions * 0.004),
      comments: Math.round(impressions * 0.0006),
      shares: Math.round(impressions * 0.0004),
      saves: Math.round(impressions * 0.0008),
      clicks,
      conversions: Math.round(clicks * (0.03 + 0.06 * seeded(p.campaignId, "conv", text, image))),
    };
  }

  const progress = 1 - Math.exp(-hours / 48);
  const views = Math.round(progress * (600 + 3400 * seeded(p.id, "views")));
  const likes = Math.round(views * (0.03 + 0.05 * seeded(p.id, "likes")));
  return {
    ...ZERO,
    views,
    impressions: views,
    reach: Math.round(views * 0.7),
    likes,
    comments: Math.round(likes * 0.08),
    shares: Math.round(likes * 0.05),
    saves: p.platform === "INSTAGRAM" ? Math.round(likes * 0.1) : 0,
  };
}

function isDue(p: PublicationWithLatestStat, now: number) {
  if (p.status === "UNPUBLISHED") return false;
  if (!p.demo && !p.externalId) return false; // DEMO: demo publications sync without an id
  const last = p.stats[0]?.recordedAt.getTime();
  if (last === undefined) return true;
  if (now - last < MIN_SYNC_INTERVAL_MS) return false;
  if (p.endsAt && last > p.endsAt.getTime() + AFTER_END_MS) return false;
  return true;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const results: PromiseSettledResult<R>[] = [];
  for (let i = 0; i < items.length; i += limit) {
    results.push(...(await Promise.allSettled(items.slice(i, i + limit).map(fn))));
  }
  return results;
}

type SyncPlatform = OrganicPlatform | "META_ADS";

/** A token for a platform and the ids of the accounts it was issued for. */
type Access = { token: string; accountIds: string[] };

async function resolveAccess(tenantId: string, platform: SyncPlatform): Promise<Access | null> {
  if (platform === "META_ADS") {
    const [encrypted, accountIds] = await Promise.all([
      getMetaAdsTokenEncrypted(tenantId),
      getConnectedAdAccountIds(tenantId),
    ]);
    const token = decryptSecret(encrypted);
    return token ? { token, accountIds } : null;
  }
  const account = await getSocialAccount(tenantId, platform);
  if (!account || account.demo) return null; // DEMO: demo accounts have no token
  return { token: await accessToken(account), accountIds: [account.externalId] };
}

function accessResolver(tenantId: string) {
  const cache = new Map<SyncPlatform, Promise<Access | null>>();
  return (platform: SyncPlatform) => {
    if (!cache.has(platform)) cache.set(platform, resolveAccess(tenantId, platform));
    return cache.get(platform)!;
  };
}

const isSyncPlatform = (platform: Platform): platform is SyncPlatform =>
  platform === "META_ADS" || isOrganicPlatform(platform);

/**
 * Meta answers "does not exist" both for deleted objects and for objects the token
 * can't read, so only trust it while the publication's account is still connected.
 */
async function markIfDeleted(
  p: PublicationWithLatestStat,
  access: ReturnType<typeof accessResolver>,
  error: unknown,
) {
  if (isMetaObjectMissing(error) && isSyncPlatform(p.platform)) {
    const current = await access(p.platform).catch(() => null);
    if (current?.accountIds.includes(p.accountExternalId)) {
      await updateAdStatus(p, { status: "UNPUBLISHED", effectiveStatus: "DELETED" });
      return;
    }
  }
  console.error(`[insights] ${p.platform} ${p.id} failed:`, error);
}

async function fetchMetrics(
  p: PublicationWithLatestStat,
  access: ReturnType<typeof accessResolver>,
): Promise<SyncResult> {
  if (p.demo) return { metrics: demoMetrics(p) }; // DEMO: simulated stats
  const platform = p.platform;
  if (!isSyncPlatform(platform)) return { metrics: ZERO };
  const accessToken = (await access(platform))?.token;
  if (!accessToken) throw new Error(`No ${platform} token`);
  const id = p.externalId!;
  switch (platform) {
    case "META_ADS":
      return adMetrics(id, accessToken);
    case "INSTAGRAM":
      return { metrics: await instagramMetrics(id, accessToken) };
    case "FACEBOOK":
      return { metrics: await facebookMetrics(id, accessToken) };
    case "THREADS":
      return { metrics: await threadsMetrics(id, accessToken) };
  }
}

function toInsightView(p: PublicationWithLatestStat): PublicationInsightView {
  const stat = p.stats[0];
  return {
    ...toPublicationView(p),
    campaignId: p.campaign.id,
    campaignTitle: p.campaign.title,
    imageUrl:
      (p.imageVariant === "B" && p.campaign.imageUrlB) || p.campaign.imageUrl,
    adTestId: p.adTestId,
    metaCampaignId: p.metaCampaignId,
    stats: stat
      ? {
          views: stat.views,
          impressions: stat.impressions,
          reach: stat.reach,
          likes: stat.likes,
          comments: stat.comments,
          shares: stat.shares,
          saves: stat.saves,
          clicks: stat.clicks,
          conversions: stat.conversions,
          ctr: stat.ctr,
          recordedAt: stat.recordedAt.toISOString(),
        }
      : null,
  };
}

export async function getStoredInsights(where: {
  tenantId: string;
  campaignId?: string;
}): Promise<PublicationInsightView[]> {
  return (await getPublicationsForInsights(where)).map(toInsightView);
}

export async function syncInsights(where: {
  tenantId: string;
  campaignId?: string;
}): Promise<PublicationInsightView[]> {
  const publications = await getPublicationsForInsights(where);
  const now = Date.now();
  const due = publications.filter((p) => isDue(p, now));

  if (due.length) {
    const access = accessResolver(where.tenantId);
    const results = await mapLimit(due, CONCURRENCY, (p) => fetchMetrics(p, access));
    const statusUpdates: Promise<unknown>[] = [];
    const rows = results.flatMap((r, i) => {
      const p = due[i];
      if (r.status === "rejected") {
        statusUpdates.push(markIfDeleted(p, access, r.reason));
        return [];
      }
      const { metrics: m, adStatus } = r.value;

      if (adStatus) {
        const next = fromMetaAdStatus(adStatus);
        if (
          next.status !== p.status ||
          next.effectiveStatus !== p.effectiveStatus ||
          (next.metaCampaignStatus !== undefined &&
            next.metaCampaignStatus !== p.metaCampaignStatus)
        ) {
          statusUpdates.push(updateAdStatus(p, next));
        }
      }

      return [
        {
          ...m,
          publicationId: p.id,
          ctr: m.impressions ? (m.clicks / m.impressions) * 100 : 0,
        },
      ];
    });

    // One failed status update must not stop the stats of every other publication being saved.
    for (const r of await Promise.allSettled(statusUpdates)) {
      if (r.status === "rejected") console.error("[insights] status update failed:", r.reason);
    }
    if (rows.length) await createPublicationStats(rows);
  }

  const fresh = due.length ? await getPublicationsForInsights(where) : publications;
  return fresh.map(toInsightView);
}