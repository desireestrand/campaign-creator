"use client";

import type { Variant } from "@prisma/client";
import Field from "@/components/ui/Field";
import SegmentedControl from "@/components/ui/SegmentedControl";
import {
  MIN_DAILY_BUDGET,
  type AdSettingsView,
} from "@/validators/adSettingsValidator";
import { badgeOwner, inputSingleClass, mutedText } from "@/utils/styles";

export interface MetaAdsAvailability {
  text: Record<Variant, boolean>;
  image: Record<Variant, boolean>;
}

export type AdDefaults = Pick<AdSettingsView, "defaultDailyBudget" | "defaultDeliveryMode">;

export interface MetaAdsPlan {
  textVariants: Variant[];
  imageVariants: Variant[];
  deliveryMode: AdSettingsView["defaultDeliveryMode"];
  dailyBudget: string;
  /** datetime-local values (local time), "" when unset */
  scheduledFor: string;
  endsAt: string;
}

const VARIANTS: Variant[] = ["A", "B"];

export function initialMetaAdsPlan(
  available: MetaAdsAvailability,
  defaults: AdDefaults,
): MetaAdsPlan {
  return {
    textVariants: VARIANTS.filter((v) => available.text[v]),
    imageVariants: VARIANTS.filter((v) => available.image[v]),
    deliveryMode: defaults.defaultDeliveryMode,
    dailyBudget: String(defaults.defaultDailyBudget),
    scheduledFor: "",
    endsAt: "",
  };
}

export const comboCount = (plan: MetaAdsPlan) =>
  plan.textVariants.length * plan.imageVariants.length;

/** Swedish validation message, or "" when the plan can be published. */
export function metaAdsPlanError(plan: MetaAdsPlan): string {
  if (!plan.textVariants.length) return "Välj minst en text.";
  if (!plan.imageVariants.length) return "Välj minst en bild.";
  const budget = Number(plan.dailyBudget);
  if (!Number.isInteger(budget) || budget < MIN_DAILY_BUDGET) {
    return `Dagsbudgeten måste vara ett heltal på minst ${MIN_DAILY_BUDGET}.`;
  }
  if (plan.deliveryMode === "ALTERNATING" && !plan.endsAt) {
    return "Växlande leverans kräver ett slutdatum.";
  }
  if (plan.endsAt) {
    const start = plan.scheduledFor ? new Date(plan.scheduledFor) : new Date();
    if (new Date(plan.endsAt) <= start) return "Slutdatum måste vara efter start.";
  }
  return "";
}

export function metaAdsPayload(plan: MetaAdsPlan) {
  const iso = (v: string) => (v ? new Date(v).toISOString() : null);
  return {
    textVariants: plan.textVariants,
    imageVariants: plan.imageVariants,
    deliveryMode: plan.deliveryMode,
    dailyBudget: Number(plan.dailyBudget),
    scheduledFor: iso(plan.scheduledFor),
    endsAt: iso(plan.endsAt),
  };
}

export const DELIVERY_OPTIONS: {
  value: AdSettingsView["defaultDeliveryMode"];
  label: string;
  title: string;
}[] = [
  {
    value: "SIMULTANEOUS",
    label: "Samtidigt",
    title: "Alla kombinationer i samma annonsgrupp och budget",
  },
  {
    value: "ALTERNATING",
    label: "Varannan gång",
    title: "Kombinationerna turas om under dygnet, med roterande tider",
  },
];

function VariantToggle({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={`flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium ${
        disabled
          ? "cursor-not-allowed border-gray-200 text-gray-400"
          : checked
            ? "cursor-pointer border-pink-200 bg-pink-50 text-pink-700"
            : "cursor-pointer border-gray-200 text-gray-700"
      }`}
      title={disabled ? `${label} finns inte än` : undefined}
    >
      <input
        type="checkbox"
        className="accent-pink-600"
        checked={checked && !disabled}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

export default function MetaAdsPlanForm({
  plan,
  available,
  disabled,
  onChange,
}: {
  plan: MetaAdsPlan;
  available: MetaAdsAvailability;
  disabled: boolean;
  onChange: (plan: MetaAdsPlan) => void;
}) {
  const toggle = (key: "textVariants" | "imageVariants", v: Variant, on: boolean) =>
    onChange({
      ...plan,
      [key]: on
        ? VARIANTS.filter((x) => x === v || plan[key].includes(x))
        : plan[key].filter((x) => x !== v),
    });
  const count = comboCount(plan);

  return (
    <fieldset disabled={disabled} className="mt-4 space-y-4">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-gray-900">Varianter</span>
          <span className={badgeOwner} aria-live="polite">
            {count} {count === 1 ? "annonskombination skapas" : "annonskombinationer skapas"}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {VARIANTS.map((v) => (
            <VariantToggle
              key={`text-${v}`}
              label={`Text ${v}`}
              checked={plan.textVariants.includes(v)}
              disabled={!available.text[v]}
              onChange={(on) => toggle("textVariants", v, on)}
            />
          ))}
          {VARIANTS.map((v) => (
            <VariantToggle
              key={`image-${v}`}
              label={`Bild ${v}`}
              checked={plan.imageVariants.includes(v)}
              disabled={!available.image[v]}
              onChange={(on) => toggle("imageVariants", v, on)}
            />
          ))}
        </div>
      </div>

      <Field label="Leverans">
        <SegmentedControl
          label="Leverans"
          fullWidth
          value={plan.deliveryMode}
          onChange={(deliveryMode) => onChange({ ...plan, deliveryMode })}
          options={DELIVERY_OPTIONS}
        />
      </Field>

      <Field label="Dagsbudget" htmlFor="ads-budget">
        <input
          id="ads-budget"
          type="number"
          inputMode="numeric"
          min={MIN_DAILY_BUDGET}
          step={1}
          value={plan.dailyBudget}
          onChange={(e) => onChange({ ...plan, dailyBudget: e.target.value })}
          className={inputSingleClass}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Start (valfritt)" htmlFor="ads-start">
          <input
            id="ads-start"
            type="datetime-local"
            value={plan.scheduledFor}
            onChange={(e) => onChange({ ...plan, scheduledFor: e.target.value })}
            className={inputSingleClass}
          />
        </Field>
        <Field
          label={plan.deliveryMode === "ALTERNATING" ? "Slut" : "Slut (valfritt)"}
          htmlFor="ads-end"
        >
          <input
            id="ads-end"
            type="datetime-local"
            value={plan.endsAt}
            onChange={(e) => onChange({ ...plan, endsAt: e.target.value })}
            className={inputSingleClass}
          />
        </Field>
      </div>

      <p className={mutedText}>
        Kampanjen skapas pausad hos Meta och startas i Ads Manager. Målgrupp och
        annonsör ställs in under Inställningar.
      </p>
    </fieldset>
  );
}
