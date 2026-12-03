import type { Variant } from "@prisma/client";
import type { PublicationView } from "./channels";

export interface StatView {
  views: number;
  impressions: number;
  reach: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  conversions: number;
  ctr: number;
  recordedAt: string;
}

export interface PublicationInsightView extends PublicationView {
  campaignId: string;
  campaignTitle: string;
  /** The campaign image this publication used (by imageVariant). */
  imageUrl: string | null;
  /** Newest snapshot of lifetime totals, or null before the first sync. */
  stats: StatView | null;
}

export interface VariantResult {
  impressions: number;
  clicks: number;
  conversions: number;
  /** Percent */
  ctr: number;
  /** Percent of clicks that converted */
  conversionRate: number;
}

export interface PermutationResult extends VariantResult {
  publicationId: string;
  textVariant: Variant;
  imageVariant: Variant;
  paused: boolean;
}

export interface ElementComparison {
  A: VariantResult | null;
  B: VariantResult | null;
  winner: Variant | null;
}

export interface AdTestSummary {
  /** What permutations are ranked by: conversion rate once there are enough conversions, otherwise CTR. */
  rankedBy: "ctr" | "conversionRate";
  permutations: PermutationResult[];
  best: PermutationResult | null;
  text: ElementComparison;
  image: ElementComparison;
}

/** Below this many conversions in total, conversion rate is too noisy to rank by. */
const MIN_CONVERSIONS = 10;

function result(rows: { impressions: number; clicks: number; conversions: number }[]): VariantResult {
  const impressions = rows.reduce((s, r) => s + r.impressions, 0);
  const clicks = rows.reduce((s, r) => s + r.clicks, 0);
  const conversions = rows.reduce((s, r) => s + r.conversions, 0);
  return {
    impressions,
    clicks,
    conversions,
    ctr: impressions ? (clicks / impressions) * 100 : 0,
    conversionRate: clicks ? (conversions / clicks) * 100 : 0,
  };
}

function compare(
  permutations: PermutationResult[],
  key: "textVariant" | "imageVariant",
  rankedBy: AdTestSummary["rankedBy"],
): ElementComparison {
  const pick = (v: Variant) => {
    const rows = permutations.filter((p) => p[key] === v);
    return rows.length ? result(rows) : null;
  };
  const A = pick("A");
  const B = pick("B");
  const winner =
    A && B && A[rankedBy] !== B[rankedBy] ? (A[rankedBy] > B[rankedBy] ? "A" : "B") : null;
  return { A, B, winner };
}

/**
 * Compares the campaign's META_ADS permutations. Uses the newest publication
 * per text × image combination, so republishing doesn't double count.
 * Element winners pool clicks/impressions across permutations rather than
 * averaging their CTRs, so a permutation with little delivery can't skew them.
 */
export function summarizeAdTest(
  publications: PublicationInsightView[],
): AdTestSummary | null {
  const latest = new Map<string, PublicationInsightView>();
  for (const p of [...publications].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    if (p.platform !== "META_ADS" || !p.textVariant || !p.imageVariant) continue;
    const key = `${p.textVariant}${p.imageVariant}`;
    if (!latest.has(key)) latest.set(key, p);
  }
  if (latest.size === 0) return null;

  const permutations: PermutationResult[] = [...latest.values()]
    .map((p) => ({
      publicationId: p.id,
      textVariant: p.textVariant!,
      imageVariant: p.imageVariant!,
      paused: p.status === "PAUSED",
      ...result([p.stats ?? { impressions: 0, clicks: 0, conversions: 0 }]),
    }))
    .sort((a, b) => `${a.textVariant}${a.imageVariant}`.localeCompare(`${b.textVariant}${b.imageVariant}`));

  const totalConversions = permutations.reduce((s, p) => s + p.conversions, 0);
  const rankedBy = totalConversions >= MIN_CONVERSIONS ? "conversionRate" : "ctr";
  const best =
    permutations
      .filter((p) => p.impressions > 0)
      .reduce<PermutationResult | null>(
        (top, p) =>
          !top ||
          p[rankedBy] > top[rankedBy] ||
          (p[rankedBy] === top[rankedBy] && p.ctr > top.ctr)
            ? p
            : top,
        null,
      );

  return {
    rankedBy,
    permutations,
    best,
    text: compare(permutations, "textVariant", rankedBy),
    image: compare(permutations, "imageVariant", rankedBy),
  };
}
