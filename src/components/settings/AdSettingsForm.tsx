"use client";

import { useState, type FormEvent } from "react";
import { Megaphone } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field from "@/components/ui/Field";
import SaveButton from "@/components/ui/SaveButton";
import SegmentedControl from "@/components/ui/SegmentedControl";
import TagInput from "@/components/ui/TagInput";
import { DELIVERY_OPTIONS } from "@/components/campaigns/MetaAdsPlanForm";
import {
  MAX_AD_AGE,
  MAX_AD_COUNTRIES,
  MIN_AD_AGE,
  MIN_DAILY_BUDGET,
  type AdSettingsInput,
  type AdSettingsView,
} from "@/validators/adSettingsValidator";
import { parseErrorResponse } from "@/utils/error";
import { cardClass, cardFooter, inputSingleClass, mutedText } from "@/utils/styles";

interface Draft {
  beneficiary: string;
  payor: string;
  countries: string[];
  ageMin: string;
  defaultDailyBudget: string;
  defaultDeliveryMode: AdSettingsView["defaultDeliveryMode"];
}

const draftFrom = (s: AdSettingsView): Draft => ({
  beneficiary: s.beneficiary ?? "",
  payor: s.payor ?? "",
  countries: s.countries,
  ageMin: String(s.ageMin),
  defaultDailyBudget: String(s.defaultDailyBudget),
  defaultDeliveryMode: s.defaultDeliveryMode,
});

export default function AdSettingsForm({
  initial,
  pageName,
  canEdit,
}: {
  initial: AdSettingsView;
  /** Connected Facebook Page; used when no advertiser is set. */
  pageName: string | null;
  canEdit: boolean;
}) {
  const [saved, setSaved] = useState(() => draftFrom(initial));
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const edit = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const pagePlaceholder = pageName ?? "Facebook-sidans namn";

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    const body: AdSettingsInput = {
      beneficiary: draft.beneficiary,
      payor: draft.payor,
      countries: draft.countries,
      ageMin: Number(draft.ageMin),
      defaultDailyBudget: Number(draft.defaultDailyBudget),
      defaultDeliveryMode: draft.defaultDeliveryMode,
    };
    try {
      const res = await fetch("/api/workspace/ads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        throw new Error(
          await parseErrorResponse(res, "Kunde inte spara annonsinställningarna"),
        );
      }
      const { settings } = (await res.json()) as { settings: AdSettingsView };
      const next = draftFrom(settings);
      setSaved(next);
      setDraft(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte spara");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`${cardClass} flex h-full flex-col overflow-hidden text-xs`}
    >
      <CardHeader title="Annonser" icon={Megaphone} />

      <div className="flex-1 divide-y divide-gray-200">
        {error && (
          <div className="px-6 py-4">
            <ErrorMessage message={error} />
          </div>
        )}

        <fieldset disabled={!canEdit || saving} className="divide-y divide-gray-200">
          <div className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Annonsör" htmlFor="ads-beneficiary" optional>
                <input
                  id="ads-beneficiary"
                  type="text"
                  maxLength={100}
                  placeholder={pagePlaceholder}
                  value={draft.beneficiary}
                  onChange={(e) => edit({ beneficiary: e.target.value })}
                  className={inputSingleClass}
                />
              </Field>
              <Field label="Betalare" htmlFor="ads-payor" optional>
                <input
                  id="ads-payor"
                  type="text"
                  maxLength={100}
                  placeholder={draft.beneficiary || pagePlaceholder}
                  value={draft.payor}
                  onChange={(e) => edit({ payor: e.target.value })}
                  className={inputSingleClass}
                />
              </Field>
            </div>
            <p className={mutedText}>
              Visas i annonser som når EU, enligt EU:s förordning om digitala
              tjänster. Lämna tomt för att använda Facebook-sidans namn.
            </p>
          </div>

          <div className="grid gap-4 p-6 sm:grid-cols-[1fr_8rem]">
            <Field
              label="Länder"
              htmlFor="ads-country-input"
              aside={`${draft.countries.length}/${MAX_AD_COUNTRIES}`}
            >
              <TagInput
                id="ads-country-input"
                tags={draft.countries}
                onChange={(countries) =>
                  edit({ countries: countries.map((c) => c.toUpperCase()) })
                }
                max={MAX_AD_COUNTRIES}
                placeholder="Landskod, t.ex. SE, NO"
                listLabel="Länder"
              />
            </Field>
            <Field label="Lägsta ålder" htmlFor="ads-age-min">
              <input
                id="ads-age-min"
                type="number"
                inputMode="numeric"
                min={MIN_AD_AGE}
                max={MAX_AD_AGE}
                step={1}
                value={draft.ageMin}
                onChange={(e) => edit({ ageMin: e.target.value })}
                className={inputSingleClass}
              />
            </Field>
          </div>

          <div className="grid gap-4 p-6 sm:grid-cols-2">
            <Field label="Standardleverans">
              <SegmentedControl
                label="Standardleverans"
                fullWidth
                value={draft.defaultDeliveryMode}
                onChange={(defaultDeliveryMode) => edit({ defaultDeliveryMode })}
                options={DELIVERY_OPTIONS}
              />
            </Field>
            <Field label="Standardbudget per dag" htmlFor="ads-default-budget">
              <input
                id="ads-default-budget"
                type="number"
                inputMode="numeric"
                min={MIN_DAILY_BUDGET}
                step={1}
                value={draft.defaultDailyBudget}
                onChange={(e) => edit({ defaultDailyBudget: e.target.value })}
                className={inputSingleClass}
              />
            </Field>
          </div>
        </fieldset>
      </div>

      {canEdit && (
        <div className={`mt-auto ${cardFooter} justify-end`}>
          <SaveButton saving={saving} dirty={dirty} />
        </div>
      )}
    </form>
  );
}
