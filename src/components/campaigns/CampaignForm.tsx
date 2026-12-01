"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  Loader2,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { Awareness } from "@prisma/client";
import {
  AWARENESS,
  CAMPAIGN_PROMPT_MAX,
  type AwarenessOption,
} from "@/lib/campaignOptions";
import { generateCampaign } from "@/utils/campaignService";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field, { CharCount } from "@/components/ui/Field";
import SegmentedControl from "@/components/ui/SegmentedControl";
import {
  badgeOwner,
  buttonLg,
  buttonPrimary,
  cardClass,
  cardFooter,
  inputClass,
  inputSingleClass,
  mutedText,
} from "@/utils/styles";

const AWARENESS_OPTIONS = (
  Object.entries(AWARENESS) as [Awareness, AwarenessOption][]
).map(([value, option]) => ({ value, label: option.label }));

/**
 * The server writes the copy first, then both images, in one request, so the
 * step is estimated from typical timings.
 */
function generationStep(seconds: number) {
  if (seconds < 15) return "Skriver texter för alla kanaler…";
  if (seconds < 45) return "Skapar bilder…";
  return "Nästan klar…";
}

export default function CampaignForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [awareness, setAwareness] = useState<Awareness>("COLD");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [imageStyle, setImageStyle] = useState("");
  const [ctaLink, setCtaLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [elapsed, setElapsed] = useState(0);

  const hasAdvancedValues = Boolean(imageStyle.trim() || ctaLink.trim());

  // Seconds since generation started, to show which step is likely running.
  useEffect(() => {
    if (!loading) return;
    const started = Date.now();
    const timer = setInterval(
      () => setElapsed(Math.floor((Date.now() - started) / 1000)),
      1000,
    );
    return () => {
      clearInterval(timer);
      setElapsed(0);
    };
  }, [loading]);

  async function handleGenerate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      const { campaign } = await generateCampaign({
        prompt,
        awareness,
        imageStyle,
        ctaLink: ctaLink.trim(),
      });

      router.push(`/editor/${campaign.id}`);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Genereringen misslyckades",
      );
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleGenerate}
      aria-busy={loading}
      className={`${cardClass} flex flex-col overflow-hidden text-xs`}
    >
      <fieldset disabled={loading} className="divide-y divide-gray-200">
        {error && (
          <div className="px-6 py-4">
            <ErrorMessage message={error} />
          </div>
        )}

        <div className="p-6">
          <Field
            label="Vad handlar kampanjen om?"
            htmlFor="prompt"
            aside={
              <CharCount value={prompt.length} max={CAMPAIGN_PROMPT_MAX} />
            }
          >
            <textarea
              id="prompt"
              required
              autoFocus
              rows={5}
              maxLength={CAMPAIGN_PROMPT_MAX}
              placeholder="Beskriv erbjudande, mål och målgrupp. T.ex. Lansering av ekologisk cold brew med 20 % rabatt första veckan…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className={`${inputClass} resize-y leading-relaxed`}
            />
          </Field>
        </div>

        <div className="p-6">
          <Field label="Målgrupp">
            <div className="flex flex-wrap items-center gap-3">
              <SegmentedControl
                label="Målgrupp"
                options={AWARENESS_OPTIONS}
                value={awareness}
                onChange={setAwareness}
              />
              <span className={mutedText}>{AWARENESS[awareness].hint}</span>
            </div>
          </Field>
        </div>

        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            aria-expanded={showAdvanced}
            className="flex w-full items-center justify-between px-6 py-3.5 text-left font-medium text-gray-700 transition hover:bg-gray-50"
          >
            <span className="flex items-center gap-2">
              <SlidersHorizontal
                className="h-3.5 w-3.5 text-gray-400"
                aria-hidden
              />
              Kampanjinställningar
              {hasAdvancedValues && !showAdvanced && (
                <span className={badgeOwner}>Anpassad</span>
              )}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-gray-400 transition-transform ${
                showAdvanced ? "rotate-180" : ""
              }`}
              aria-hidden
            />
          </button>

          {showAdvanced && (
            <div className="grid gap-4 border-t border-gray-100 bg-gray-50/40 p-6 sm:grid-cols-2">
              <Field label="Bildstil" htmlFor="imageStyle">
                <input
                  id="imageStyle"
                  type="text"
                  maxLength={200}
                  placeholder="t.ex. Livsstilsfoto i naturligt ljus"
                  value={imageStyle}
                  onChange={(e) => setImageStyle(e.target.value)}
                  className={inputSingleClass}
                />
              </Field>

              <Field label="CTA-länk" htmlFor="ctaLink">
                <input
                  id="ctaLink"
                  type="text"
                  inputMode="url"
                  autoComplete="url"
                  maxLength={300}
                  placeholder="t.ex. blacafe.se/kampanj"
                  value={ctaLink}
                  onChange={(e) => setCtaLink(e.target.value)}
                  className={`${inputSingleClass} font-mono`}
                />
              </Field>
            </div>
          )}
        </div>
      </fieldset>

      <div className={cardFooter}>
        {loading && (
          <p aria-live="polite" className={`min-w-0 ${mutedText}`}>
            {generationStep(elapsed)}{" "}
            <span className="text-gray-500">Tar oftast under en minut.</span>
          </p>
        )}
        <button
          type="submit"
          disabled={loading || !prompt.trim()}
          className={`${buttonPrimary} ${buttonLg} ml-auto`}
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            <Sparkles className="h-4 w-4" aria-hidden />
          )}
          <span>{loading ? "Genererar…" : "Generera"}</span>
        </button>
      </div>
    </form>
  );
}
