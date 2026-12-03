import { z } from "zod";

export const MIN_DAILY_BUDGET = 10;
export const MAX_DAILY_BUDGET = 100_000;
export const MIN_AD_AGE = 18;
export const MAX_AD_AGE = 65;
export const MAX_AD_COUNTRIES = 25;

export const adDeliveryModeSchema = z.enum(["SIMULTANEOUS", "ALTERNATING"]);

export const dailyBudgetSchema = z
  .number()
  .int("Dagsbudgeten måste vara ett heltal")
  .min(MIN_DAILY_BUDGET, `Dagsbudgeten måste vara minst ${MIN_DAILY_BUDGET}`)
  .max(MAX_DAILY_BUDGET);

const optionalName = z
  .string()
  .trim()
  .max(100, "Namnet är för långt")
  .nullable()
  .optional()
  .transform((v) => v || null);

export const adSettingsSchema = z.object({
  beneficiary: optionalName,
  payor: optionalName,
  countries: z
    .array(
      z
        .string()
        .trim()
        .toUpperCase()
        .regex(/^[A-Z]{2}$/, "Ange länder som landskoder, t.ex. SE"),
    )
    .min(1, "Välj minst ett land")
    .max(MAX_AD_COUNTRIES)
    .transform((list) => [...new Set(list)]),
  ageMin: z
    .number()
    .int()
    .min(MIN_AD_AGE, `Lägsta ålder är ${MIN_AD_AGE}`)
    .max(MAX_AD_AGE, `Högsta tillåtna värde är ${MAX_AD_AGE}`),
  defaultDailyBudget: dailyBudgetSchema,
  defaultDeliveryMode: adDeliveryModeSchema,
});

export type AdSettingsInput = z.input<typeof adSettingsSchema>;
export type AdSettingsView = z.output<typeof adSettingsSchema>;

export const DEFAULT_AD_SETTINGS: AdSettingsView = {
  beneficiary: null,
  payor: null,
  countries: ["SE"],
  ageMin: 18,
  defaultDailyBudget: 100,
  defaultDeliveryMode: "SIMULTANEOUS",
};
