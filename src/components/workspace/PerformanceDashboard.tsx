"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { BarChart3, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import DataTable, {
  cellClass,
  cellData,
  cellMuted,
  rowClass,
} from "@/components/ui/DataTable";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Select from "@/components/ui/Select";
import StatusCard from "@/components/ui/StatusCard";
import { useSortedRows, type Column } from "@/components/ui/SortableTable";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import AdTestLeaderboard from "@/components/workspace/AdTestLeaderboard";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import {
  PUBLISH_PLATFORMS,
  type PublicationView,
  type PublishPlatform,
} from "@/lib/publishing/channels";
import {
  summarizeAdTest,
  type PublicationInsightView,
} from "@/lib/publishing/insightsSummary";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeNeutral,
  badgeSuccess,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  mutedText,
} from "@/utils/styles";

type Row = PublicationInsightView;
type ChannelFilter = "ALL" | PublishPlatform;

const count = new Intl.NumberFormat("sv-SE");
const pct = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium" });
const timeFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "short",
  timeStyle: "short",
});

const CHANNELS: PublishPlatform[] = [
  "META_ADS",
  ...PUBLISH_PLATFORMS.filter((p) => p !== "META_ADS"),
];

const STATUS_BADGE: Record<Row["status"], { label: string; className: string }> = {
  PUBLISHED: { label: "Publicerad", className: badgeSuccess },
  PAUSED: { label: "Pausad", className: badgeNeutral },
  UNPUBLISHED: { label: "Avpublicerad", className: badgeNeutral },
  FAILED: { label: "Misslyckad", className: badgeNeutral },
};

const views = (r: Row) => r.stats?.views ?? 0;

const COLUMNS: Column<Row>[] = [
  { label: "Inlägg", sort: (r) => r.campaignTitle },
  { label: "Publicerad", sort: (r) => r.createdAt, firstDir: "desc" },
  { label: "Visningar", sort: views, firstDir: "desc", alignRight: true },
  { label: "Gilla", sort: (r) => r.stats?.likes ?? 0, firstDir: "desc", alignRight: true },
  {
    label: "Kommentarer",
    sort: (r) => r.stats?.comments ?? 0,
    firstDir: "desc",
    alignRight: true,
  },
  { label: "Status", sort: (r) => r.status },
  { label: "Länk", srOnly: true },
];

function Kpi({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <div className={`${cardClass} space-y-1 px-5 py-4`}>
      <div className={`text-xs ${mutedText}`}>{label}</div>
      <div className="text-2xl font-semibold text-gray-900 tabular-nums">{value}</div>
      {detail && <div className={`text-xs tabular-nums ${mutedText}`}>{detail}</div>}
    </div>
  );
}

export default function PerformanceDashboard({
  initialPublications,
  initialCampaignId,
}: {
  initialPublications: Row[];
  initialCampaignId: string | null;
}) {
  const [publications, setPublications] = useState(initialPublications);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [channel, setChannel] = useState<ChannelFilter>("ALL");
  const [campaignId, setCampaignId] = useState(initialCampaignId ?? "");

  async function refresh() {
    setRefreshing(true);
    setError("");
    try {
      const res = await fetch("/api/workspace/insights");
      if (!res.ok) {
        throw new Error(await parseErrorResponse(res, "Kunde inte uppdatera resultaten"));
      }
      setPublications(((await res.json()) as { publications: Row[] }).publications);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte uppdatera resultaten");
    } finally {
      setRefreshing(false);
    }
  }

  // The server render shows stored numbers; fetch fresh ones once on load.
  const loaded = useRef(false);
  useEffect(() => {
    if (loaded.current || !initialPublications.length) return;
    loaded.current = true;
    void refresh();
  }, [initialPublications.length]);

  function selectCampaign(id: string) {
    setCampaignId(id);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("campaign", id);
    else url.searchParams.delete("campaign");
    window.history.replaceState(window.history.state, "", url);
  }

  function onPaused(updated: PublicationView) {
    setPublications((list) =>
      list.map((p) => (p.id === updated.id ? { ...p, ...updated } : p)),
    );
  }

  const campaigns = useMemo(() => {
    const byId = new Map<string, string>();
    for (const p of publications) byId.set(p.campaignId, p.campaignTitle);
    return [...byId].map(([id, title]) => ({ id, title }));
  }, [publications]);

  const inCampaign = useMemo(
    () => publications.filter((p) => !campaignId || p.campaignId === campaignId),
    [publications, campaignId],
  );
  const rows = useMemo(
    () => inCampaign.filter((p) => channel === "ALL" || p.platform === channel),
    [inCampaign, channel],
  );
  const { sorted, sort, toggleSort } = useSortedRows(rows, COLUMNS, {
    label: "Publicerad",
    dir: "desc",
  });

  const totals = useMemo(() => {
    const sum = (pick: (s: NonNullable<Row["stats"]>) => number, list = rows) =>
      list.reduce((acc, r) => acc + (r.stats ? pick(r.stats) : 0), 0);
    const ads = rows.filter((r) => r.platform === "META_ADS");
    const adImpressions = sum((s) => s.impressions, ads);
    const adClicks = sum((s) => s.clicks, ads);
    return {
      views: sum((s) => s.views),
      likes: sum((s) => s.likes),
      comments: sum((s) => s.comments),
      shares: sum((s) => s.shares),
      adClicks,
      adCtr: adImpressions ? (adClicks / adImpressions) * 100 : null,
      updatedAt: rows.reduce<string | null>(
        (max, r) => (r.stats && (!max || r.stats.recordedAt > max) ? r.stats.recordedAt : max),
        null,
      ),
    };
  }, [rows]);

  const adTests = useMemo(() => {
    if (channel !== "ALL" && channel !== "META_ADS") return [];
    return campaigns.flatMap(({ id, title }) => {
      if (campaignId && id !== campaignId) return [];
      const summary = summarizeAdTest(publications.filter((p) => p.campaignId === id));
      return summary ? [{ id, title, summary }] : [];
    });
  }, [campaigns, campaignId, channel, publications]);

  if (!publications.length) {
    return (
      <StatusCard
        icon={BarChart3}
        title="Inga resultat än"
        action={
          <Link href={CAMPAIGNS_PATH} className={buttonPrimary}>
            Till kampanjer
          </Link>
        }
      >
        Publicera en kampanj på Instagram, Facebook, Threads eller som
        Meta-annons, så visas resultaten här.
      </StatusCard>
    );
  }

  const engagement = totals.likes + totals.comments + totals.shares;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="Kanal"
            value={channel}
            onChange={setChannel}
            options={[
              { value: "ALL", label: "Alla", count: inCampaign.length },
              ...CHANNELS.map((p) => ({
                value: p,
                label: PLATFORM_LABELS[p],
                count: inCampaign.filter((r) => r.platform === p).length,
              })),
            ]}
          />
          <Select
            aria-label="Kampanj"
            value={campaignId}
            onChange={(e) => selectCampaign(e.target.value)}
            className="w-56"
          >
            <option value="">Alla kampanjer</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex items-center gap-3">
          {totals.updatedAt && (
            <span className={`text-xs ${mutedText}`}>
              Uppdaterad {timeFormat.format(new Date(totals.updatedAt))}
            </span>
          )}
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className={`${buttonSecondary} ${buttonSm}`}
          >
            {refreshing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
            )}
            Uppdatera resultat
          </button>
        </div>
      </div>

      <ErrorMessage message={error} />

      <div className="grid gap-4 sm:grid-cols-3">
        <Kpi label="Visningar" value={count.format(totals.views)} />
        <Kpi
          label="Engagemang"
          value={count.format(engagement)}
          detail={`${count.format(totals.likes)} gilla · ${count.format(totals.comments)} kommentarer · ${count.format(totals.shares)} delningar`}
        />
        <Kpi
          label="Snitt-CTR annonser"
          value={totals.adCtr === null ? "–" : `${pct.format(totals.adCtr)} %`}
          detail={
            totals.adCtr === null ? "Inga annonsvisningar än" : `${count.format(totals.adClicks)} klick`
          }
        />
      </div>

      {adTests.map(({ id, title, summary }) => (
        <AdTestLeaderboard
          key={id}
          title={`A/B-test: ${title}`}
          summary={summary}
          statusOf={(pid) => publications.find((p) => p.id === pid)?.status}
          onPaused={onPaused}
        />
      ))}

      <DataTable
        columns={COLUMNS}
        sort={sort}
        onSort={toggleSort}
        emptyText={sorted.length ? null : "Inga publiceringar matchar filtret."}
      >
        {sorted.map((r) => {
          const badge = STATUS_BADGE[r.status];
          return (
            <tr key={r.id} className={rowClass}>
              <td className={cellClass}>
                <span className="flex min-w-0 items-center gap-3">
                  {r.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs of unknown origin
                    <img
                      src={r.imageUrl}
                      alt=""
                      className="h-9 w-9 shrink-0 rounded-md border border-gray-200 object-cover"
                    />
                  ) : (
                    <span className="h-9 w-9 shrink-0 rounded-md border border-gray-200 bg-gray-50" />
                  )}
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5">
                      <PlatformIcon platform={r.platform} size="sm" />
                      <span className="max-w-64 truncate font-medium text-gray-900">
                        {r.campaignTitle}
                      </span>
                    </span>
                    <span className={`block ${mutedText}`}>
                      {PLATFORM_LABELS[r.platform]}
                      {r.platform === "META_ADS" &&
                        r.textVariant &&
                        ` · Text ${r.textVariant} + Bild ${r.imageVariant}`}
                      {r.demo && " · demo"}
                    </span>
                  </span>
                </span>
              </td>
              <td className={cellMuted}>{dateFormat.format(new Date(r.createdAt))}</td>
              <td className={`${cellData} text-right tabular-nums`}>
                {r.stats ? count.format(r.stats.views) : "–"}
              </td>
              <td className={`${cellData} text-right tabular-nums`}>
                {r.stats ? count.format(r.stats.likes) : "–"}
              </td>
              <td className={`${cellData} text-right tabular-nums`}>
                {r.stats ? count.format(r.stats.comments) : "–"}
              </td>
              <td className={cellClass}>
                <span className={badge.className}>{badge.label}</span>
              </td>
              <td className={`${cellClass} text-right`}>
                {r.permalink && (
                  <a
                    href={r.permalink}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Öppna ${PLATFORM_LABELS[r.platform]}-inlägget`}
                    className="inline-flex text-gray-500 hover:text-pink-700"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  </a>
                )}
              </td>
            </tr>
          );
        })}
      </DataTable>
    </div>
  );
}
