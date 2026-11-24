"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Loader2,
  SlidersHorizontal,
  ChevronDown,
  Store,
} from "lucide-react";
import Link from "next/link";
import { AWARENESS, FRAMEWORKS } from "@/lib/campaignOptions";
import { generateCampaign } from "@/utils/campaignService";
import ErrorMessage from "./ErrorMessage";
import SectionTitle from "./SectionTitle";
import {
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardPad,
  inputClass,
  labelClass,
  mutedText,
} from "@/utils/styles";

function SelectField({ id, label, options, value, onChange }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${inputClass} bg-white`}
      >
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function TextField({ id, label, placeholder, value, onChange }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        maxLength={200}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={inputClass}
      />
    </div>
  );
}

export default function CampaignForm({ defaultOrgName, brandDefaults }) {
  const router = useRouter();
  const [orgName, setOrgName] = useState(defaultOrgName);
  const [goal, setGoal] = useState("");
  const [tonality, setTonality] = useState(brandDefaults.toneOfVoice ?? "");
  const [targetGroup, setTargetGroup] = useState(
    brandDefaults.targetAudience ?? "",
  );
  const [description, setDescription] = useState("");
  const [brandDescription, setBrandDescription] = useState(
    brandDefaults.brandDescription ?? "",
  );
  const [forbiddenWords, setForbiddenWords] = useState(
    (brandDefaults.forbiddenWords ?? []).join(", "),
  );
  const [preferredCtaStyle, setPreferredCtaStyle] = useState(
    brandDefaults.preferredCtaStyle ?? "",
  );
  const [framework, setFramework] = useState(FRAMEWORKS[0].id);
  const [awareness, setAwareness] = useState(AWARENESS[0].id);
  const [imageStyle, setImageStyle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleGenerate(e) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");

    try {
      const { campaign } = await generateCampaign({
        orgName,
        goal,
        tonality,
        targetGroup,
        description,
        framework,
        awareness,
        imageStyle,
        brandDescription,
        forbiddenWords: forbiddenWords
          .split(/[\n,]/)
          .map((word) => word.trim())
          .filter(Boolean),
        preferredCtaStyle,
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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
          <div>
            <label htmlFor="orgName" className={labelClass}>
              Varumärke / organisation
            </label>
            <input
              id="orgName"
              type="text"
              required
              value={orgName}
              onChange={(e) => setOrgName(e.target.value)}
              className={inputClass}
            />
          </div>

          <TextField
            id="goal"
            label="Mål"
            placeholder="t.ex. Öka försäljningen under lanseringsveckan"
            value={goal}
            onChange={setGoal}
          />
          <TextField
            id="tonality"
            label="Tonalitet"
            placeholder="t.ex. Kvick och personlig"
            value={tonality}
            onChange={setTonality}
          />

          <div>
            <label htmlFor="targetGroup" className={labelClass}>
              Målgrupp
            </label>
            <input
              id="targetGroup"
              type="text"
              required
              maxLength={200}
              placeholder="t.ex. Miljömedvetna småbarnsföräldrar i Stockholm"
              value={targetGroup}
              onChange={(e) => setTargetGroup(e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className={labelClass}>
            Vad handlar kampanjen om?
          </label>
          <textarea
            id="description"
            required
            rows={4}
            placeholder="t.ex. Vi lanserar vår nya ekologiska cold brew med havremjölk i Stockholm. 20 % rabatt på första onlinebeställningen, hållbar förpackning, sommarkänsla."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={inputClass}
          />
        </div>

        <details className="group" open={false}>
          <summary
            className={`${buttonSecondary} ${buttonSm} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
          >
            <Store className="h-3.5 w-3.5" />
            Från varumärkesprofilen
            <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" />
          </summary>
          <div className="mt-5 space-y-5">
            <p className={`text-xs ${mutedText}`}>
              Förifyllt från{" "}
              <Link href="/profile" className="underline hover:text-gray-900">
                varumärkesprofilen
              </Link>
              . Ändringar här gäller bara den här kampanjen.
            </p>
            <div>
              <label htmlFor="brandDescription" className={labelClass}>
                Om varumärket
              </label>
              <textarea
                id="brandDescription"
                rows={3}
                maxLength={2000}
                placeholder="Beskriv produkter, styrkor och vad som särskiljer er."
                value={brandDescription}
                onChange={(e) => setBrandDescription(e.target.value)}
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 md:gap-6">
              <TextField
                id="forbiddenWords"
                label="Ord att undvika"
                placeholder="Kommaseparerade, t.ex. billig, unik"
                value={forbiddenWords}
                onChange={setForbiddenWords}
              />
              <TextField
                id="preferredCtaStyle"
                label="CTA-stil"
                placeholder="t.ex. Tydlig, konkret och låg tröskel"
                value={preferredCtaStyle}
                onChange={setPreferredCtaStyle}
              />
            </div>
          </div>
        </details>

        <details className="group/adv">
          <summary
            className={`${buttonSecondary} ${buttonSm} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Avancerat
            <ChevronDown className="h-3.5 w-3.5 transition group-open/adv:rotate-180" />
          </summary>
          <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-3 md:gap-6">
            <SelectField
              id="framework"
              label="Copy-ramverk"
              options={FRAMEWORKS}
              value={framework}
              onChange={setFramework}
            />
            <SelectField
              id="awareness"
              label="Publikens kännedom"
              options={AWARENESS}
              value={awareness}
              onChange={setAwareness}
            />
            <TextField
              id="imageStyle"
              label="Bildstil"
              placeholder="t.ex. Livsstilsfoto i naturligt ljus"
              value={imageStyle}
              onChange={setImageStyle}
            />
          </div>
        </details>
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
