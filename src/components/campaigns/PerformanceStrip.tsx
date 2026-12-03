"use client";

import Link from "next/link";
import { BarChart3, ChevronRight, Trophy } from "lucide-react";
import type { PublishPlatform } from "@/lib/publishing/channels";
import type {
  AdTestSummary,
  PublicationInsightView,
} from "@/lib/publishing/insightsSummary";
import { PERFORMANCE_PATH } from "@/lib/navigation";

const count = new Intl.NumberFormat("sv-SE");
const percent = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });

export interface CampaignInsights {
  publications: PublicationInsightView[];
  adTest: AdTestSummary | null;
}

function adSummary(adTest: AdTestSummary | null) {
  const best = adTest?.best;
  if (!best) return "Annonserna har inga visningar än";
  const metric =
    adTest.rankedBy === "conversionRate"
      ? `${percent.format(best.conversionRate)} % konvertering`
      : `${percent.format(best.ctr)} % CTR`;
  return `Vinnare: Text ${best.textVariant} + Bild ${best.imageVariant} · ${metric}`;
}

function organicSummary(publication: PublicationInsightView | undefined) {
  const s = publication?.stats;
  if (!s) return "Statistiken hämtas …";
  const parts = [
    s.views > 0 && `${count.format(s.views)} visningar`,
    `${count.format(s.likes)} gilla`,
    s.comments > 0 && `${count.format(s.comments)} kommentarer`,
  ].filter(Boolean);
  return parts.join(" · ");
}

/** One-line result for the channel, linking to the full Resultat page. */
export default function PerformanceStrip({
  campaignId,
  platform,
  insights,
}: {
  campaignId: string;
  platform: PublishPlatform;
  insights: CampaignInsights;
}) {
  const own = insights.publications.filter((p) => p.platform === platform);
  if (!own.length) return null;
  const isAd = platform === "META_ADS";
  const Icon = isAd && insights.adTest?.best ? Trophy : BarChart3;

  return (
    <Link
      href={`${PERFORMANCE_PATH}?campaign=${campaignId}`}
      className="group flex items-center gap-2 border-b border-gray-200 bg-gray-50 px-5 py-2 text-xs text-gray-700 hover:bg-gray-100"
    >
      <Icon className="h-3.5 w-3.5 shrink-0 text-pink-600" aria-hidden />
      <span className="min-w-0 flex-1 truncate tabular-nums">
        {isAd ? adSummary(insights.adTest) : organicSummary(own[0])}
      </span>
      <span className="flex shrink-0 items-center gap-0.5 font-medium text-pink-700 group-hover:underline">
        Resultat
        <ChevronRight className="h-3.5 w-3.5" aria-hidden />
      </span>
    </Link>
  );
}
