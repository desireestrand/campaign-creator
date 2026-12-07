"use client";

import type { Variant } from "@prisma/client";
import { Square, SquareCheck } from "lucide-react";
import Field from "@/components/ui/Field";
import SegmentedControl from "@/components/ui/SegmentedControl";
import type { AdToggle } from "@/lib/publishing/adStatus";
import {
  MIN_DAILY_BUDGET,
  type AdSettingsView,
} from "@/validators/adSettingsValidator";
import { inputSingleClass, mutedText, subtleText, textPrimary } from "@/utils/styles";

export interface MetaAdsAvailability {
  text: Record<Variant, boolean>;
  image: Record<Variant, boolean>;
}

export type AdDefaults = Pick<AdSettingsView, "defaultDailyBudget" | "defaultDeliveryMode">;

type DeliveryMode = AdSettingsView["defaultDeliveryMode"];
type StartMode = "now" | "scheduled";
type EndMode = "open" | "7" | "14" | "30" | "custom";

export interface MetaAdsPlan {
  status: AdToggle;
  textVariants: Variant[];
  imageVariants: Variant[];
  deliveryMode: DeliveryMode;
  dailyBudget: string;
  startMode: StartMode;
  endMode: EndMode;
  scheduledFor: string;
  endsAt: string;
  openedAt: number;
}

export interface PlanIssue {
  field: "budget" | "start" | "end";
  message: string;
}

const VARIANTS: Variant[] = ["A", "B"];
const DAY_MS = 24 * 60 * 60 * 1000;

export const DELIVERY_OPTIONS: {
  value: DeliveryMode;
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

const STATUS_OPTIONS: { value: AdToggle; label: string; title: string }[] = [
  {
    value: "PAUSED",
    label: "Pausad",
    title: "Skapas pausad hos Meta. Ingen budget används förrän du aktiverar.",
  },
  {
    value: "ACTIVE",
    label: "Aktiv",
    title: "Börjar visas efter Metas granskning och debiteras enligt budgeten.",
  },
];

const START_OPTIONS: { value: StartMode; label: string }[] = [
  { value: "now", label: "Direkt" },
  { value: "scheduled", label: "Schemalägg" },
];

const END_OPTIONS: { value: EndMode; label: string }[] = [
  { value: "open", label: "Löpande" },
  { value: "7", label: "7 dagar" },
  { value: "14", label: "14 dagar" },
  { value: "30", label: "30 dagar" },
  { value: "custom", label: "Datum" },
];

function toLocalInput(ms: number) {
  const offset = new Date(ms).getTimezoneOffset() * 60_000;
  return new Date(ms - offset).toISOString().slice(0, 16);
}

function startMs(plan: MetaAdsPlan, now: number) {
  return plan.startMode === "scheduled" && plan.scheduledFor
    ? new Date(plan.scheduledFor).getTime()
    : now;
}

function endMs(plan: MetaAdsPlan, now: number): number | null {
  if (plan.endMode === "open") return null;
  if (plan.endMode === "custom") {
    return plan.endsAt ? new Date(plan.endsAt).getTime() : null;
  }
  return startMs(plan, now) + Number(plan.endMode) * DAY_MS;
}

export function initialMetaAdsPlan(
  available: MetaAdsAvailability,
  defaults: AdDefaults,
): MetaAdsPlan {
  return {
    status: "PAUSED",
    textVariants: VARIANTS.filter((v) => available.text[v]),
    imageVariants: VARIANTS.filter((v) => available.image[v]),
    deliveryMode: defaults.defaultDeliveryMode,
    dailyBudget: String(defaults.defaultDailyBudget),
    startMode: "now",
    endMode: defaults.defaultDeliveryMode === "ALTERNATING" ? "14" : "open",
    scheduledFor: "",
    endsAt: "",
    openedAt: Date.now(),
  };
}

export const comboCount = (plan: MetaAdsPlan) =>
  plan.textVariants.length * plan.imageVariants.length;

export function metaAdsPlanIssue(plan: MetaAdsPlan): PlanIssue | null {
  const budget = Number(plan.dailyBudget);
  if (!Number.isInteger(budget) || budget < MIN_DAILY_BUDGET) {
    return { field: "budget", message: `Minst ${MIN_DAILY_BUDGET}, i heltal.` };
  }
  const now = plan.openedAt;
  if (plan.startMode === "scheduled") {
    if (!plan.scheduledFor) return { field: "start", message: "Välj starttid." };
    if (startMs(plan, now) < now) {
      return { field: "start", message: "Starttiden har passerat." };
    }
  }
  if (plan.deliveryMode === "ALTERNATING" && plan.endMode === "open") {
    return { field: "end", message: "Varannan gång kräver ett slut." };
  }
  if (plan.endMode === "custom" && !plan.endsAt) {
    return { field: "end", message: "Välj slutdatum." };
  }
  const end = endMs(plan, now);
  if (end !== null && end <= startMs(plan, now)) {
    return { field: "end", message: "Slut måste vara efter start." };
  }
  return null;
}

export function metaAdsPayload(plan: MetaAdsPlan) {
  const end = endMs(plan, Date.now());
  return {
    status: plan.status,
    textVariants: plan.textVariants,
    imageVariants: plan.imageVariants,
    deliveryMode: plan.deliveryMode,
    dailyBudget: Number(plan.dailyBudget),
    scheduledFor:
      plan.startMode === "scheduled" && plan.scheduledFor
        ? new Date(plan.scheduledFor).toISOString()
        : null,
    endsAt: end === null ? null : new Date(end).toISOString(),
  };
}

function VariantToggles({
  label,
  kind,
  selected,
  available,
  onChange,
}: {
  label: string;
  kind: string;
  selected: Variant[];
  available: Record<Variant, boolean>;
  onChange: (selected: Variant[]) => void;
}) {
  return (
    <div role="group" aria-label={label} className="grid grid-cols-2 gap-2">
      {VARIANTS.map((v) => {
        const exists = available[v];
        const on = exists && selected.includes(v);
        const last = on && selected.length === 1;
        const Icon = on ? SquareCheck : Square;
        return (
          <button
            key={v}
            type="button"
            aria-pressed={on}
            disabled={!exists}
            title={!exists ? "Finns inte" : last ? "Minst en krävs" : undefined}
            onClick={() => {
              if (last) return;
              onChange(
                on
                  ? selected.filter((x) => x !== v)
                  : VARIANTS.filter((x) => x === v || selected.includes(x)),
              );
            }}
            className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-medium transition disabled:opacity-40 ${
              on
                ? "border-pink-200 bg-pink-50 text-pink-700"
                : "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:text-gray-900"
            }`}
          >
            <Icon
              className={`h-4 w-4 shrink-0 ${on ? "text-pink-600" : "text-gray-400"}`}
              aria-hidden
            />
            {kind} {v}
          </button>
        );
      })}
    </div>
  );
}

function FieldError({
  issue,
  field,
}: {
  issue: PlanIssue | null;
  field: PlanIssue["field"];
}) {
  if (issue?.field !== field) return null;
  return (
    <p id={`ads-${field}-error`} className="text-xs text-red-600">
      {issue.message}
    </p>
  );
}

const dateInputClass = `${inputSingleClass} aria-invalid:border-red-400 aria-invalid:focus:border-red-500 aria-invalid:focus:ring-red-500`;

const invalidProps =(issue: PlanIssue | null, field: PlanIssue["field"]) =>
  issue?.field === field
    ? { "aria-invalid": true, "aria-describedby": `ads-${field}-error` }
    : {};

export default function MetaAdsPlanForm({
  plan,
  available,
  currency,
  disabled,
  onChange,
}: {
  plan: MetaAdsPlan;
  available: MetaAdsAvailability;
  currency: string | null;
  disabled: boolean;
  onChange: (plan: MetaAdsPlan) => void;
}) {
  const set = (patch: Partial<MetaAdsPlan>) => onChange({ ...plan, ...patch });
  const issue = metaAdsPlanIssue(plan);
  const count = comboCount(plan);
  const minInput = toLocalInput(plan.openedAt);

  const money = (amount: number) =>
    currency
      ? new Intl.NumberFormat("sv-SE", {
          style: "currency",
          currency,
          maximumFractionDigits: 0,
        }).format(amount)
      : new Intl.NumberFormat("sv-SE").format(amount);

  const budget = Number(plan.dailyBudget);
  const end = issue ? null : endMs(plan, plan.openedAt);
  const days =
    end === null
      ? null
      : Math.max(1, Math.ceil((end - startMs(plan, plan.openedAt)) / DAY_MS));

  return (
    <fieldset disabled={disabled} className="space-y-4">
      <Field
        label={
          <>
            Varianter
            <span className={`ml-1 font-normal ${subtleText}`}>({count})</span>
          </>
        }
      >
        <div className="grid gap-2 sm:grid-cols-2">
          <VariantToggles
            label="Texter"
            kind="Text"
            selected={plan.textVariants}
            available={available.text}
            onChange={(textVariants) => set({ textVariants })}
          />
          <VariantToggles
            label="Bilder"
            kind="Bild"
            selected={plan.imageVariants}
            available={available.image}
            onChange={(imageVariants) => set({ imageVariants })}
          />
        </div>
      </Field>

      <div className="grid items-start gap-4 sm:grid-cols-[2fr_3fr]">
        <Field label="Leverans">
          <SegmentedControl
            label="Leverans"
            fullWidth
            value={plan.deliveryMode}
            onChange={(deliveryMode) =>
              set({
                deliveryMode,
                ...(deliveryMode === "ALTERNATING" &&
                  plan.endMode === "open" && { endMode: "14" as const }),
              })
            }
            options={DELIVERY_OPTIONS}
          />
        </Field>
        <Field label="Dagsbudget" htmlFor="ads-budget">
          <div className="relative">
            <input
              id="ads-budget"
              type="number"
              inputMode="numeric"
              min={MIN_DAILY_BUDGET}
              step={1}
              value={plan.dailyBudget}
              onChange={(e) => set({ dailyBudget: e.target.value })}
              className={`${inputSingleClass} ${currency ? "pr-12" : ""}`}
              {...invalidProps(issue, "budget")}
            />
            {currency && (
              <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-gray-400">
                {currency}
              </span>
            )}
          </div>
          <FieldError issue={issue} field="budget" />
        </Field>
      </div>

      <div className="grid items-start gap-4 sm:grid-cols-[2fr_3fr]">
        <div className="space-y-2">
          <Field label="Start">
            <SegmentedControl
              label="Start"
              fullWidth
              value={plan.startMode}
              onChange={(startMode) => set({ startMode })}
              options={START_OPTIONS}
            />
          </Field>
          {plan.startMode === "scheduled" && (
            <input
              id="ads-start"
              aria-label="Starttid"
              type="datetime-local"
              min={minInput}
              value={plan.scheduledFor}
              onChange={(e) => set({ scheduledFor: e.target.value })}
              className={dateInputClass}
              aria-invalid={!!plan.scheduledFor && issue?.field === "start"}
              title={issue?.field === "start" ? issue.message : undefined}
            />
          )}
        </div>
        <div className="space-y-2">
          <Field label="Slut">
            <SegmentedControl
              label="Slut"
              fullWidth
              value={plan.endMode}
              onChange={(endMode) => set({ endMode })}
              options={END_OPTIONS.filter(
                (o) => o.value !== "open" || plan.deliveryMode !== "ALTERNATING",
              )}
            />
          </Field>
          {plan.endMode === "custom" && (
            <input
              id="ads-end"
              aria-label="Slutdatum"
              type="datetime-local"
              min={
                plan.startMode === "scheduled" && plan.scheduledFor
                  ? plan.scheduledFor
                  : minInput
              }
              value={plan.endsAt}
              onChange={(e) => set({ endsAt: e.target.value })}
              className={dateInputClass}
              aria-invalid={!!plan.endsAt && issue?.field === "end"}
              title={issue?.field === "end" ? issue.message : undefined}
            />
          )}
        </div>
      </div>

      <Field label="Status">
        <SegmentedControl
          label="Status"
          fullWidth
          value={plan.status}
          onChange={(status) => set({ status })}
          options={STATUS_OPTIONS}
        />
      </Field>

      <div
        aria-live="polite"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg border border-gray-200 bg-gray-50 px-3.5 py-2.5 tabular-nums"
      >
        <span className={textPrimary}>
          {count} {count === 1 ? "annons" : "annonser"}
        </span>
        <span className={mutedText}>
          {Number.isFinite(budget) && budget > 0 ? `${money(budget)}/dag` : "–"}
          {days !== null && (
            <>
              {" · "}
              {days} {days === 1 ? "dag" : "dagar"}
              {" · "}
              <span className={textPrimary}>≈ {money(budget * days)}</span>
            </>
          )}
        </span>
      </div>
    </fieldset>
  );
}
