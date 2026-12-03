"use client";

import { useState } from "react";
import { Lightbulb, Pause, Trophy } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import type { PublicationView } from "@/lib/publishing/channels";
import type {
  AdTestSummary,
  ElementComparison,
  PermutationResult,
} from "@/lib/publishing/insightsSummary";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeNeutral,
  badgeSuccess,
  buttonSecondary,
  buttonSm,
  cardClass,
  mutedText,
} from "@/utils/styles";

const count = new Intl.NumberFormat("sv-SE");
const pct = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 1 });
const lift = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 });

const METRIC_LABEL: Record<AdTestSummary["rankedBy"], string> = {
  ctr: "CTR",
  conversionRate: "konverteringsgrad",
};

/** "Bild B presterar 28 % bättre än Bild A (CTR)", or null without a clear winner. */
function elementInsight(
  label: string,
  comparison: ElementComparison,
  rankedBy: AdTestSummary["rankedBy"],
) {
  const { winner } = comparison;
  if (!winner) return null;
  const loser = winner === "A" ? "B" : "A";
  const w = comparison[winner]![rankedBy];
  const l = comparison[loser]![rankedBy];
  if (l <= 0) return null;
  return `${label} ${winner} presterar ${lift.format(((w - l) / l) * 100)} % bättre än ${label} ${loser} (${METRIC_LABEL[rankedBy]})`;
}

export default function AdTestLeaderboard({
  title,
  summary,
  statusOf,
  onPaused,
}: {
  title: string;
  summary: AdTestSummary;
  statusOf: (publicationId: string) => PublicationView["status"] | undefined;
  onPaused: (publication: PublicationView) => void;
}) {
  const [confirm, setConfirm] = useState<PermutationResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const { rankedBy } = summary;

  const ranked = [...summary.permutations].sort(
    (a, b) => b[rankedBy] - a[rankedBy] || b.ctr - a.ctr,
  );
  const insights = [
    elementInsight("Bild", summary.image, rankedBy),
    elementInsight("Text", summary.text, rankedBy),
  ].filter((s): s is string => !!s);

  async function pause(p: PermutationResult) {
    setPending(true);
    setError("");
    try {
      const res = await fetch(`/api/publications/${p.publicationId}/pause`, {
        method: "POST",
      });
      if (!res.ok) throw new Error(await parseErrorResponse(res, "Kunde inte pausa"));
      const { publication } = (await res.json()) as { publication: PublicationView };
      onPaused(publication);
      setConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte pausa");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className={`${cardClass} overflow-hidden text-xs`}>
      <CardHeader title={title} icon={Trophy} />

      {insights.length > 0 && (
        <div className="flex items-start gap-2 border-b border-gray-200 bg-pink-50/60 px-6 py-3 text-pink-900">
          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          <p className="space-x-3">
            {insights.map((s) => (
              <span key={s}>{s}.</span>
            ))}
          </p>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-160 text-left">
          <thead className={`border-b border-gray-200 ${mutedText}`}>
            <tr>
              <th className="px-6 py-2.5 font-medium">Kombination</th>
              <th className="px-3 py-2.5 text-right font-medium">Visningar</th>
              <th className="px-3 py-2.5 text-right font-medium">Klick</th>
              <th className="px-3 py-2.5 text-right font-medium">CTR</th>
              <th className="px-3 py-2.5 text-right font-medium">Konverteringar</th>
              <th className="px-3 py-2.5 text-right font-medium">Konv.-grad</th>
              <th className="px-6 py-2.5">
                <span className="sr-only">Åtgärd</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 tabular-nums">
            {ranked.map((p, index) => {
              const isBest = summary.best?.publicationId === p.publicationId;
              const status = statusOf(p.publicationId);
              return (
                <tr key={p.publicationId} className="h-12">
                  <td className="px-6">
                    <span className="flex items-center gap-2">
                      <span className={`w-4 ${mutedText}`}>{index + 1}.</span>
                      <span className="font-medium text-gray-900">
                        Text {p.textVariant} + Bild {p.imageVariant}
                      </span>
                      {isBest && <span className={badgeSuccess}>Vinnare</span>}
                      {status === "PAUSED" && (
                        <span className={badgeNeutral}>Pausad</span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 text-right">{count.format(p.impressions)}</td>
                  <td className="px-3 text-right">{count.format(p.clicks)}</td>
                  <td className="px-3 text-right font-medium text-gray-900">
                    {pct.format(p.ctr)} %
                  </td>
                  <td className="px-3 text-right">{count.format(p.conversions)}</td>
                  <td className="px-3 text-right">{pct.format(p.conversionRate)} %</td>
                  <td className="px-6 text-right">
                    {!isBest && status === "PUBLISHED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setError("");
                          setConfirm(p);
                        }}
                        className={`${buttonSecondary} ${buttonSm}`}
                      >
                        <Pause className="h-3 w-3" aria-hidden />
                        Pausa annons
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ConfirmModal
        isOpen={!!confirm}
        variant="primary"
        title={
          confirm
            ? `Pausa Text ${confirm.textVariant} + Bild ${confirm.imageVariant}?`
            : ""
        }
        description="Annonsen slutar visas. De andra kombinationerna fortsätter, och resultaten hittills sparas."
        confirmText="Pausa annons"
        pending={pending}
        onConfirm={() => confirm && pause(confirm)}
        onClose={() => setConfirm(null)}
      >
        <ErrorMessage message={error} />
      </ConfirmModal>
    </section>
  );
}
