"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, Loader2 } from "lucide-react";
import type { Awareness } from "@prisma/client";
import {
  AWARENESS,
  CAMPAIGN_PROMPT_MAX,
  type AwarenessOption,
} from "@/lib/campaignOptions";
import { generateCampaign } from "@/utils/campaignService";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SectionTitle from "@/components/ui/SectionTitle";
import {
  buttonPrimary,
  cardClass,
  cardPad,
  inputClass,
  labelClass,
  mutedText,
} from "@/utils/styles";

function AwarenessToggle({
  value,
  onChange,
}: {
  value: Awareness;
  onChange: (value: Awareness) => void;
}) {
  return (
    <div>
      <span id="awareness-label" className={labelClass}>
        Målgruppens kännedom
      </span>
      <div
        role="radiogroup"
        aria-labelledby="awareness-label"
        className="grid grid-cols-2 gap-1 rounded-lg border bg-gray-100 p-1"
      >
        {(Object.entries(AWARENESS) as [Awareness, AwarenessOption][]).map(([id, option]) => {
          const active = value === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              title={option.hint}
              onClick={() => onChange(id)}
              className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                active
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-900"
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function CampaignForm() {
  const router = useRouter();
  const [prompt, setPrompt] = useState("");
  const [awareness, setAwareness] = useState<Awareness>("COLD");
  const [imageStyle, setImageStyle] = useState("");
  const [ctaLink, setCtaLink] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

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
      className={`${cardClass} ${cardPad} space-y-6`}
    >
      <SectionTitle>Ny kampanj</SectionTitle>

      <ErrorMessage message={error} />

      <fieldset disabled={loading} className="space-y-5">
        <div>
          <label htmlFor="prompt" className={labelClass}>
            Beskriv kampanjen
          </label>
          <textarea
            id="prompt"
            required
            rows={7}
            maxLength={CAMPAIGN_PROMPT_MAX}
            placeholder="Vad handlar kampanjen om, vad vill ni uppnå, vem riktar den sig till och vilken ton ska den ha? T.ex. Vi lanserar vår nya ekologiska cold brew med havremjölk i Stockholm. Målet är att driva onlineförsäljning under lanseringsveckan med 20 % rabatt på första beställningen. Målgrupp: miljömedvetna 25–40-åringar. Ton: kvick och personlig."
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className={inputClass}
          />
          <div
            className={`mt-1 flex justify-between gap-4 text-xs ${mutedText}`}
          >
            <span>
              Varumärke, ton och ord att undvika hämtas från{" "}
              <Link href="/profile" className="underline hover:text-gray-900">
                varumärkesprofilen
              </Link>
              .
            </span>
            <span className="shrink-0 tabular-nums">
              {prompt.length} / {CAMPAIGN_PROMPT_MAX}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
          <AwarenessToggle value={awareness} onChange={setAwareness} />

          <div>
            <label htmlFor="imageStyle" className={labelClass}>
              Bildstil
            </label>
            <input
              id="imageStyle"
              type="text"
              maxLength={200}
              placeholder="t.ex. Livsstilsfoto i naturligt ljus"
              value={imageStyle}
              onChange={(e) => setImageStyle(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="ctaLink" className={labelClass}>
              CTA-länk
            </label>
            <input
              id="ctaLink"
              type="text"
              inputMode="url"
              autoComplete="url"
              maxLength={300}
              placeholder="t.ex. blacafe.se/kampanj"
              value={ctaLink}
              onChange={(e) => setCtaLink(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </fieldset>

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:gap-4">
        <button type="submit" disabled={loading} className={buttonPrimary}>
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Sparkles className="h-4 w-4" />
          )}
          Generera kampanj
        </button>
        <p
          role="status"
          className={`text-xs ${mutedText} ${loading ? "" : "invisible"}`}
        >
          Det kan ta en liten stund.
        </p>
      </div>
    </form>
  );
}
