"use client";

import { useId, useState } from "react";
import { ChevronDown, Lightbulb, Pause, Trophy } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ConfirmModal from "@/components/ui/ConfirmModal";
import {
  cellActions,
  cellClass,
  cellData,
  rowClassFor,
} from "@/components/ui/DataTable";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Notice from "@/components/ui/Notice";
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
  buttonGhost,
  buttonSecondary,
  buttonSm,
  cardClass,
  textMeta,
  textPrimary,
} from "@/utils/styles";

const count = new Intl.NumberFormat("sv-SE");
const lift = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 });

/** "Bild B presterar 28 % bättre än Bild A", or null without a clear winner. */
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
  return `${label} ${winner} presterar ${lift.format(((w - l) / l) * 100)} % bättre än ${label} ${loser}`;
}

export default function AdTestLeaderboard({
  title,
  meta,
  summary,
  statusOf,
  onPaused,
}: {
  title: string;
  /** Muted after the title, e.g. when the test was published. */
  meta?: string;
  summary: AdTestSummary;
  statusOf: (publicationId: string) => PublicationView["status"] | undefined;
  onPaused: (publication: PublicationView) => void;
}) {
  const [confirm, setConfirm] = useState<PermutationResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const { rankedBy } = summary;

  const ranked = [...summary.permutations].sort(
    (a, b) => b[rankedBy] - a[rankedBy] || b.ctr - a.ctr,
  );
  const insights = [
    elementInsight("Bild", summary.image, rankedBy),
    elementInsight("Text", summary.text, rankedBy),
  ].filter((s): s is string => !!s);
  // Collapsed: only the winner row, or just the header while there is no winner.
  const collapsed = summary.best ? ranked.slice(0, 1) : [];
  const visible = expanded ? ranked : collapsed;
  const hasDetails = ranked.length > collapsed.length || insights.length > 0;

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
      <CardHeader
        title={title}
        meta={meta}
        icon={Trophy}
        count={summary.permutations.length}
        action={
          hasDetails && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={detailsId}
              onClick={() => setExpanded((v) => !v)}
              className={`${buttonGhost} ${buttonSm}`}
            >
              {expanded ? "Dölj" : "Visa alla"}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
          )
        }
      />

      {expanded && insights.length > 0 && (
        <div className="border-b border-gray-200 px-6 py-4">
          <Notice tone="info" icon={Lightbulb}>
            {insights.map((s) => `${s}.`).join(" ")}
          </Notice>
        </div>
      )}

      {visible.length > 0 && (
      <div id={detailsId} className="overflow-x-auto">
        <table className="w-full min-w-120 table-fixed text-left text-xs">
          <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
            <tr>
              <th scope="col" className="px-4 py-3.5 font-medium">Kombination</th>
              <th scope="col" className="w-32 px-4 py-3.5 text-right font-medium">Visningar</th>
              <th scope="col" className="w-32 px-4 py-3.5 text-right font-medium">Klick</th>
              <th scope="col" className="w-40 px-4 py-3.5">
                <span className="sr-only">Åtgärd</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {visible.map((p, index) => {
              const isBest = summary.best?.publicationId === p.publicationId;
              const status = statusOf(p.publicationId);
              return (
                <tr key={p.publicationId} className={rowClassFor(isBest)}>
                  <td className={cellClass}>
                    <span className="flex items-center gap-2">
                      <span className={`w-4 ${textMeta}`}>{index + 1}.</span>
                      <span className={textPrimary}>
                        Text {p.textVariant} + Bild {p.imageVariant}
                      </span>
                      {isBest && (
                        <span className={badgeSuccess}>
                          <Trophy className="h-3 w-3" aria-hidden />
                          Vinnare
                        </span>
                      )}
                      {status === "PAUSED" && (
                        <span className={badgeNeutral}>Pausad</span>
                      )}
                    </span>
                  </td>
                  <td className={`${cellData} text-right`}>{count.format(p.impressions)}</td>
                  <td className={`${cellData} text-right font-semibold`}>
                    {count.format(p.clicks)}
                  </td>
                  <td className={cellActions}>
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
      )}

      <ConfirmModal
        isOpen={!!confirm}
        variant="primary"
        title={
          confirm
            ? `Pausa Text ${confirm.textVariant} + Bild ${confirm.imageVariant}?`
            : ""
        }
        description="Övriga kombinationer fortsätter."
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
