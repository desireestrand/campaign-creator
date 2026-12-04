"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  ChevronDown,
  ExternalLink,
  Eye,
  Heart,
  Loader2,
  MousePointerClick,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import DataTable, {
  cellActions,
  cellClass,
  cellData,
  cellMeta,
  rowClass,
} from "@/components/ui/DataTable";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SegmentedControl from "@/components/ui/SegmentedControl";
import Select from "@/components/ui/Select";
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
import { adStatusInfo, type AdStatusTone } from "@/lib/publishing/adStatus";
import {
  groupAdTests,
  summarizeAdTest,
  type PublicationInsightView,
} from "@/lib/publishing/insightsSummary";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeDanger,
  badgeNeutral,
  badgeSuccess,
  badgeWarn,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  iconTile,
  mutedText,
  textMeta,
  textPrimary,
} from "@/utils/styles";

type Row = PublicationInsightView;
type ChannelFilter = "ALL" | PublishPlatform;

const count = new Intl.NumberFormat("sv-SE");
const dateFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "medium" });
const testTimeFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium",
  timeStyle: "short",
});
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
  PAUSED: { label: "Pausad", className: badgeWarn },
  UNPUBLISHED: { label: "Avpublicerad", className: badgeNeutral },
  FAILED: { label: "Misslyckad", className: badgeDanger },
};

const TONE_BADGE: Record<AdStatusTone, string> = {
  success: badgeSuccess,
  warn: badgeWarn,
  neutral: badgeNeutral,
  danger: badgeDanger,
};

/** Ads also show Meta's effective status, e.g. "Kampanj pausad". */
function statusBadge(r: Row) {
  if (r.platform !== "META_ADS") return STATUS_BADGE[r.status];
  const info = adStatusInfo(r);
  return { label: info.label, className: TONE_BADGE[info.tone] };
}

const views = (r: Row) => r.stats?.views ?? 0;

// Fixed widths; the post column takes the rest. Status gets extra left room after the numbers.
const COLUMNS: Column<Row>[] = [
  { label: "Inlägg", sort: (r) => r.campaignTitle },
  { label: "Publicerad", sort: (r) => r.createdAt, firstDir: "desc", className: "w-32" },
  { label: "Visningar", sort: views, firstDir: "desc", alignRight: true, className: "w-28" },
  {
    label: "Gilla",
    sort: (r) => r.stats?.likes ?? 0,
    firstDir: "desc",
    alignRight: true,
    className: "w-24",
  },
  {
    label: "Klick",
    sort: (r) => r.stats?.clicks ?? 0,
    firstDir: "desc",
    alignRight: true,
    className: "w-24",
  },
  { label: "Status", sort: (r) => r.status, className: "w-36 !pl-10" },
  { label: "Åtgärd", srOnly: true, pinned: true, className: "w-44" },
];

function Kpi({
  label,
  icon: Icon,
  value,
}: {
  label: string;
  icon: LucideIcon;
  value: string;
}) {
  return (
    <div className={`${cardClass} flex items-start justify-between gap-4 p-6`}>
      <div className="space-y-1.5">
        <dt className={`text-sm font-medium ${mutedText}`}>{label}</dt>
        <dd className="text-3xl font-bold tracking-tight tabular-nums text-gray-900 sm:text-4xl">
          {value}
        </dd>
      </div>
      <div className={iconTile}>
        <Icon className="h-5 w-5" aria-hidden />
      </div>
    </div>
  );
}

type Period = "7" | "30" | "90" | "ALL";
export type PerformanceSection = "posts" | "tests";

const PERIODS: { value: Period; label: string }[] = [
  { value: "7", label: "Senaste 7 dagarna" },
  { value: "30", label: "Senaste 30 dagarna" },
  { value: "90", label: "Senaste 90 dagarna" },
  { value: "ALL", label: "All tid" },
];

const DAY_MS = 24 * 60 * 60 * 1000;
const POSTS_PAGE = 25;
const TESTS_PAGE = 10;

/** First `size` items, growing on "Visa fler"; starts over when resetKey changes. */
function usePaged<T>(items: T[], resetKey: string, size: number) {
  const [page, setPage] = useState({ key: resetKey, count: size });
  const count = page.key === resetKey ? page.count : size;
  return {
    visible: items.slice(0, count),
    remaining: Math.max(0, items.length - count),
    showMore: () => setPage({ key: resetKey, count: count + size }),
  };
}

function ShowMore({ remaining, onClick }: { remaining: number; onClick: () => void }) {
  if (!remaining) return null;
  return (
    <div className="flex justify-center">
      <button type="button" onClick={onClick} className={buttonSecondary}>
        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        Visa fler
        <span className={textMeta}>({count.format(remaining)})</span>
      </button>
    </div>
  );
}

export default function PerformanceDashboard({
  section,
  initialPublications,
  initialCampaignId,
}: {
  /** Which list to show; the KPIs and filters are shared. */
  section: PerformanceSection;
  initialPublications: Row[];
  initialCampaignId: string | null;
}) {
  const [publications, setPublications] = useState(initialPublications);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [channelFilter, setChannel] = useState<ChannelFilter>("ALL");
  // A/B tests are Meta ads only, so that page has no channel filter.
  const channel: ChannelFilter = section === "tests" ? "META_ADS" : channelFilter;
  const [campaignId, setCampaignId] = useState(initialCampaignId ?? "");
  const [period, setPeriod] = useState<Period>("30");
  // Reference time for the period filter; moves forward on each refresh.
  const [now, setNow] = useState(() => Date.now());

  async function refresh() {
    setRefreshing(true);
    setError("");
    try {
      const res = await fetch("/api/workspace/insights");
      if (!res.ok) {
        throw new Error(await parseErrorResponse(res, "Kunde inte uppdatera resultaten"));
      }
      setPublications(((await res.json()) as { publications: Row[] }).publications);
      setNow(Date.now());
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

  function onUpdated(updated: PublicationView[]) {
    const byId = new Map(updated.map((u) => [u.id, u]));
    setPublications((list) =>
      list.map((p) => {
        const u = byId.get(p.id);
        return u ? { ...p, ...u } : p;
      }),
    );
  }

  const campaigns = useMemo(() => {
    const byId = new Map<string, string>();
    for (const p of publications) byId.set(p.campaignId, p.campaignTitle);
    return [...byId].map(([id, title]) => ({ id, title }));
  }, [publications]);

  const inCampaign = useMemo(() => {
    const since = period === "ALL" ? null : now - Number(period) * DAY_MS;
    return publications.filter(
      (p) =>
        (!campaignId || p.campaignId === campaignId) &&
        (since === null || new Date(p.createdAt).getTime() >= since),
    );
  }, [publications, campaignId, period, now]);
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
    return {
      views: sum((s) => s.views),
      likes: sum((s) => s.likes),
      clicks: sum((s) => s.clicks),
      updatedAt: rows.reduce<string | null>(
        (max, r) => (r.stats && (!max || r.stats.recordedAt > max) ? r.stats.recordedAt : max),
        null,
      ),
    };
  }, [rows]);

  const adTests = useMemo(() => {
    if (channel !== "ALL" && channel !== "META_ADS") return [];
    return groupAdTests(inCampaign).flatMap((test) => {
      const summary = summarizeAdTest(test.publications);
      return summary
        ? [
            {
              id: test.id,
              campaignId: test.campaignId,
              publications: test.publications,
              title: test.campaignTitle,
              startedAt: testTimeFormat.format(new Date(test.startedAt)),
              summary,
            },
          ]
        : [];
    });
  }, [channel, inCampaign]);

  const filterKey = `${channel}|${campaignId}|${period}`;
  const postsPage = usePaged(sorted, `${filterKey}|${sort.label}|${sort.dir}`, POSTS_PAGE);
  const testsPage = usePaged(adTests, filterKey, TESTS_PAGE);

  if (!publications.length) {
    return (
      <div
        className={`${cardClass} flex flex-col items-center gap-3 border-dashed px-6 py-16 text-center text-xs`}
      >
        <div className={iconTile}>
          <BarChart3 className="h-5 w-5" aria-hidden />
        </div>
        <p className="text-sm font-semibold text-gray-900">Inga resultat än</p>
        <Link href={CAMPAIGNS_PATH} className={`${buttonPrimary} mt-1`}>
          Till kampanjer
        </Link>
      </div>
    );
  }


  return (
    <div className="space-y-6 text-xs">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {section === "posts" && (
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
          )}
          <Select
            aria-label="Kampanj"
            value={campaignId}
            onChange={(e) => selectCampaign(e.target.value)}
            className="sm:w-56"
          >
            <option value="">Alla kampanjer</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Period"
            value={period}
            onChange={(e) => setPeriod(e.target.value as Period)}
            className="sm:w-44"
          >
            {PERIODS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </div>
        <button
          type="button"
          onClick={refresh}
          disabled={refreshing}
          title={
            totals.updatedAt
              ? `Uppdaterad ${timeFormat.format(new Date(totals.updatedAt))}`
              : undefined
          }
          className={`${buttonSecondary} self-start lg:self-auto`}
        >
          {refreshing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          )}
          Uppdatera
        </button>
      </div>

      <ErrorMessage message={error} />

      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
        <Kpi label="Visningar" icon={Eye} value={count.format(totals.views)} />
        <Kpi label="Gilla" icon={Heart} value={count.format(totals.likes)} />
        <Kpi label="Klick" icon={MousePointerClick} value={count.format(totals.clicks)} />
      </dl>

      {section === "posts" ? (
        <div className="space-y-4">
          <DataTable
            columns={COLUMNS}
            sort={sort}
            onSort={toggleSort}
            fixed
            minWidthClass="min-w-256"
            emptyText={sorted.length ? null : "Inga publiceringar matchar filtret."}
          >
            {postsPage.visible.map((r) => {
              const badge = statusBadge(r);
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
                      <span className="min-w-0 flex-1 space-y-0.5">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <PlatformIcon platform={r.platform} size="sm" />
                          <span className={`min-w-0 truncate ${textPrimary}`}>
                            {r.campaignTitle}
                          </span>
                        </span>
                        <span className={`block truncate ${textMeta}`}>
                          {PLATFORM_LABELS[r.platform]}
                          {r.platform === "META_ADS" &&
                            r.textVariant &&
                            ` · Text ${r.textVariant} + Bild ${r.imageVariant}`}
                          {r.demo && " · demo"}
                        </span>
                      </span>
                    </span>
                  </td>
                  <td className={cellMeta}>{dateFormat.format(new Date(r.createdAt))}</td>
                  <td className={`${r.stats ? cellData : cellMeta} text-right`}>
                    {r.stats ? count.format(r.stats.views) : "–"}
                  </td>
                  <td className={`${r.stats ? cellData : cellMeta} text-right`}>
                    {r.stats ? count.format(r.stats.likes) : "–"}
                  </td>
                  <td className={`${r.stats ? cellData : cellMeta} text-right`}>
                    {r.stats ? count.format(r.stats.clicks) : "–"}
                  </td>
                  <td className={`${cellClass} pl-10!`}>
                    <span className={badge.className}>{badge.label}</span>
                  </td>
                  <td className={cellActions}>
                    {r.permalink && (
                      <a
                        href={r.permalink}
                        target="_blank"
                        rel="noreferrer"
                        className={`${buttonSecondary} ${buttonSm}`}
                      >
                        <ExternalLink className="h-3 w-3" aria-hidden />
                        Visa på {PLATFORM_LABELS[r.platform]}
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </DataTable>
          <ShowMore remaining={postsPage.remaining} onClick={postsPage.showMore} />
        </div>
      ) : adTests.length ? (
        <div className="space-y-4">
          {testsPage.visible.map((test) => (
            <AdTestLeaderboard
              key={test.id}
              title={`A/B-test: ${test.title}`}
              meta={test.startedAt}
              campaignId={test.campaignId}
              adTestId={test.id}
              summary={test.summary}
              publications={test.publications}
              onUpdated={onUpdated}
            />
          ))}
          <ShowMore remaining={testsPage.remaining} onClick={testsPage.showMore} />
        </div>
      ) : (
        <div className={`${cardClass} px-6 py-12 text-center ${mutedText}`}>
          Inga A/B-tester matchar filtret.
        </div>
      )}
    </div>
  );
}
