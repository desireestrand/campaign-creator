"use client";

import { useId, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Lightbulb,
  Pause,
  Play,
  Trophy,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import {
  cellActions,
  cellClass,
  cellData,
  rowClassFor,
} from "@/components/ui/DataTable";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Notice from "@/components/ui/Notice";
import { adStatusInfo, type AdStatusTone, type AdToggle } from "@/lib/publishing/adStatus";
import type { PublicationView } from "@/lib/publishing/channels";
import type {
  AdTestSummary,
  ElementComparison,
  PermutationResult,
  PublicationInsightView,
} from "@/lib/publishing/insightsSummary";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeDanger,
  badgeNeutral,
  badgeSuccess,
  badgeWarn,
  buttonGhost,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardHeaderTitle,
  cardIcon,
  iconButton,
  subtleText,
  textMeta,
  textPrimary,
} from "@/utils/styles";

const count = new Intl.NumberFormat("sv-SE");
const lift = new Intl.NumberFormat("sv-SE", { maximumFractionDigits: 0 });

const TONE_BADGE: Record<AdStatusTone, string> = {
  success: badgeSuccess,
  warn: badgeWarn,
  neutral: badgeNeutral,
  danger: badgeDanger,
};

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

type Confirm =
  | { kind: "ad"; permutation: PermutationResult; status: AdToggle }
  | { kind: "campaign"; status: AdToggle };

/** Copy that says plainly whether confirming starts spending money. */
function confirmCopy(
  confirm: Confirm,
  { campaignRunning, anyAdActive }: { campaignRunning: boolean; anyAdActive: boolean },
) {
  if (confirm.kind === "campaign") {
    return confirm.status === "ACTIVE"
      ? {
          title: "Starta kampanjen hos Meta?",
          description: anyAdActive
            ? "De aktiva annonserna börjar visas och ditt annonskonto debiteras enligt budgeten. Pausade kombinationer förblir pausade."
            : "Alla annonser är pausade, så ingenting visas och ingen budget används förrän du aktiverar en annons.",
          confirmText: "Starta kampanj",
        }
      : {
          title: "Pausa kampanjen?",
          description:
            "Alla annonser i testet slutar visas. Du kan starta kampanjen igen när du vill.",
          confirmText: "Pausa kampanj",
        };
  }
  const name = `Text ${confirm.permutation.textVariant} + Bild ${confirm.permutation.imageVariant}`;
  return confirm.status === "ACTIVE"
    ? {
        title: `Aktivera ${name}?`,
        description: campaignRunning
          ? "Kampanjen är igång, så annonsen börjar visas direkt och ditt annonskonto debiteras enligt budgeten."
          : "Annonsen visas först när kampanjen startas. Ingen budget används innan dess.",
        confirmText: "Aktivera annons",
      }
    : {
        title: `Pausa ${name}?`,
        description:
          "Övriga kombinationer fortsätter. Annonsen förblir pausad även om kampanjen startas om.",
        confirmText: "Pausa annons",
      };
}

export default function AdTestLeaderboard({
  title,
  meta,
  campaignId,
  adTestId,
  summary,
  publications,
  onUpdated,
}: {
  title: string;
  /** Muted after the title, e.g. when the test was published. */
  meta?: string;
  campaignId: string;
  adTestId: string;
  summary: AdTestSummary;
  /** The test's ads, for their current status. */
  publications: PublicationInsightView[];
  onUpdated: (publications: PublicationView[]) => void;
}) {
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const { rankedBy } = summary;

  const publicationOf = (id: string) => publications.find((p) => p.id === id);
  // Live tests have a Meta campaign that Flöda starts and pauses; demo tests don't.
  const live = publications.find((p) => !p.demo && p.metaCampaignId);
  const hasRunningAds = publications.some(
    (p) => p.status === "PUBLISHED" || p.status === "PAUSED",
  );
  const campaignPaused = live?.metaCampaignStatus === "PAUSED";
  const anyAdActive = publications.some((p) => p.status === "PUBLISHED");
  const adsManagerLink = live?.permalink ?? null;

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

  async function apply(c: Confirm) {
    setPending(true);
    setError("");
    const fallback = "Kunde inte ändra status";
    try {
      const res =
        c.kind === "ad"
          ? await fetch(`/api/publications/${c.permutation.publicationId}/status`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: c.status }),
            })
          : await fetch(`/api/campaigns/${campaignId}/ad-status`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ adTestId, status: c.status }),
            });
      if (!res.ok) throw new Error(await parseErrorResponse(res, fallback));
      const body = (await res.json()) as
        | { publication: PublicationView }
        | { publications: PublicationView[] };
      onUpdated("publication" in body ? [body.publication] : body.publications);
      setConfirm(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : fallback);
    } finally {
      setPending(false);
    }
  }

  function ask(c: Confirm) {
    setError("");
    setConfirm(c);
  }

  const copy =
    confirm &&
    confirmCopy(confirm, { campaignRunning: !!live && !campaignPaused, anyAdActive });

  const showNotice = !!live && hasRunningAds && (campaignPaused || !anyAdActive);
  const showInsights = expanded && insights.length > 0;
  // The header only gets a bottom border when something is shown below it.
  const hasBody = showNotice || showInsights || visible.length > 0;
  const toggle = () => setExpanded((v) => !v);

  const heading = (
    <>
      <span className={cardIcon}>
        <Trophy className="h-3.5 w-3.5" aria-hidden />
      </span>
      <h2 className={`min-w-0 truncate ${cardHeaderTitle}`}>
        {title}
        <span className={`ml-1 font-normal ${subtleText}`}>
          ({summary.permutations.length})
        </span>
        {meta && <span className={`ml-1.5 font-normal ${subtleText}`}>· {meta}</span>}
      </h2>
    </>
  );

  return (
    <section className={`${cardClass} overflow-hidden text-xs`}>
      <div
        className={`flex h-14 items-center justify-between gap-4 px-6 ${
          hasBody ? "border-b border-gray-200" : ""
        }`}
      >
        {hasDetails ? (
          <button
            type="button"
            onClick={toggle}
            aria-expanded={expanded}
            aria-controls={detailsId}
            className="flex h-full min-w-0 flex-1 items-center gap-2.5 text-left"
          >
            {heading}
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-2.5">{heading}</div>
        )}

        <div className="flex shrink-0 items-center gap-1">
          {adsManagerLink && (
            <a
              href={adsManagerLink}
              target="_blank"
              rel="noreferrer"
              className={`${buttonGhost} ${buttonSm}`}
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
              Öppna i Ads Manager
            </a>
          )}
          {live && hasRunningAds && (
            <button
              type="button"
              onClick={() =>
                ask({ kind: "campaign", status: campaignPaused ? "ACTIVE" : "PAUSED" })
              }
              className={`${campaignPaused ? buttonPrimary : buttonSecondary} ${buttonSm}`}
            >
              {campaignPaused ? (
                <Play className="h-3.5 w-3.5" aria-hidden />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden />
              )}
              {campaignPaused ? "Starta kampanj" : "Pausa kampanj"}
            </button>
          )}
          {hasDetails && (
            <button
              type="button"
              onClick={toggle}
              aria-expanded={expanded}
              aria-controls={detailsId}
              aria-label={expanded ? `Fäll ihop ${title}` : `Fäll ut ${title}`}
              className={`${iconButton} ml-2`}
            >
              {expanded ? (
                <ChevronUp className="h-4 w-4" aria-hidden />
              ) : (
                <ChevronDown className="h-4 w-4" aria-hidden />
              )}
            </button>
          )}
        </div>
      </div>

      <div id={detailsId} className="divide-y divide-gray-200">
      {showNotice && (
        <div className="px-6 py-4">
          <Notice tone="warning" icon={Pause}>
            {campaignPaused && !anyAdActive
              ? "Kampanjen och alla annonser är pausade. Ingen budget används förrän du startar kampanjen och aktiverar minst en annons (fäll ut testet)."
              : campaignPaused
                ? "Kampanjen är pausad hos Meta. Inga annonser visas och ingen budget används förrän du startar den."
                : "Alla annonser är pausade. Fäll ut testet och aktivera en annons för att börja visa den."}
          </Notice>
        </div>
      )}

      {showInsights && (
        <div className="px-6 py-4">
          <Notice tone="info" icon={Lightbulb}>
            {insights.map((s) => `${s}.`).join(" ")}
          </Notice>
        </div>
      )}

      {visible.length > 0 && (
      <div className="overflow-x-auto">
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
              const publication = publicationOf(p.publicationId);
              const info = publication && adStatusInfo(publication);
              // Running ads need no badge; a paused campaign is shown above the table.
              const badge =
                info &&
                info.tone !== "success" &&
                publication.effectiveStatus !== "CAMPAIGN_PAUSED"
                  ? info
                  : undefined;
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
                      {badge && (
                        <span className={TONE_BADGE[badge.tone]}>{badge.label}</span>
                      )}
                    </span>
                  </td>
                  <td className={`${cellData} text-right`}>{count.format(p.impressions)}</td>
                  <td className={`${cellData} text-right font-semibold`}>
                    {count.format(p.clicks)}
                  </td>
                  <td className={cellActions}>
                    {info?.canActivate ? (
                      <button
                        type="button"
                        onClick={() => ask({ kind: "ad", permutation: p, status: "ACTIVE" })}
                        className={`${buttonSecondary} ${buttonSm}`}
                      >
                        <Play className="h-3 w-3" aria-hidden />
                        Aktivera
                      </button>
                    ) : (
                      info?.canPause &&
                      !isBest && (
                        <button
                          type="button"
                          onClick={() => ask({ kind: "ad", permutation: p, status: "PAUSED" })}
                          className={`${buttonSecondary} ${buttonSm}`}
                        >
                          <Pause className="h-3 w-3" aria-hidden />
                          Pausa annons
                        </button>
                      )
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      )}
      </div>

      <ConfirmModal
        isOpen={!!confirm}
        variant="primary"
        title={copy?.title ?? ""}
        description={copy?.description}
        confirmText={copy?.confirmText}
        pending={pending}
        onConfirm={() => confirm && apply(confirm)}
        onClose={() => setConfirm(null)}
      >
        <ErrorMessage message={error} />
      </ConfirmModal>
    </section>
  );
}
