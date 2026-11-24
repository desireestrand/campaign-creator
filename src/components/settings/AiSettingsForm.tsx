"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertTriangle,
  Check,
  KeyRound,
  Loader2,
  PlugZap,
  Save,
  Trash2,
} from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import SectionTitle from "@/components/ui/SectionTitle";
import { GEMINI_TEXT_MODELS } from "@/lib/ai/models";
import type { AiSettingsInput, AiSettingsView } from "@/validators/aiValidator";
import type { AiTestResult } from "@/lib/ai/provider";
import { parseErrorResponse } from "@/utils/error";
import {
  buttonDangerSoft,
  buttonSecondary,
  buttonPrimary,
  buttonSm,
  cardClass,
  cardPad,
  hintClass,
  inputClass,
  labelClass,
  mutedText,
} from "@/utils/styles";

interface Props {
  endpoint: string;
  initial: AiSettingsView;
  description: string;
  defaultModelLabel: string;
  noKeyHint: string;
  canEdit?: boolean;
}

export default function AiSettingsForm({
  endpoint,
  initial,
  description,
  defaultModelLabel,
  noKeyHint,
  canEdit = true,
}: Props) {
  const [model, setModel] = useState(initial.model ?? "");
  const [keyHint, setKeyHint] = useState(initial.keyHint);
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiTestResult | null>(null);

  async function save(input: AiSettingsInput) {
    setSaving(true);
    setSaved(false);
    setError("");
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        throw new Error(
          await parseErrorResponse(res, "Kunde inte spara AI-inställningarna"),
        );
      }
      const { settings }: { settings: AiSettingsView } = await res.json();
      setModel(settings.model ?? "");
      setKeyHint(settings.keyHint);
      setApiKey("");
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte spara");
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch(`${endpoint}/test`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: model || null,
          apiKey: apiKey || undefined,
        } satisfies AiSettingsInput),
      });
      if (!res.ok) {
        throw new Error(
          await parseErrorResponse(res, "Det gick inte att testa nyckeln"),
        );
      }
      setTestResult(await res.json());
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : "Testet misslyckades",
      });
    } finally {
      setTesting(false);
    }
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    save({ model: model || null, apiKey: apiKey || undefined });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`${cardClass} ${cardPad} space-y-5`}
    >
      <div className="space-y-1">
        <SectionTitle>AI</SectionTitle>
        <p className={`text-sm ${mutedText}`}>{description}</p>
      </div>

      <ErrorMessage message={error} />

      <fieldset disabled={!canEdit || saving} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="ai-provider" className={labelClass}>
              Leverantör
            </label>
            <select
              id="ai-provider"
              disabled
              className={`${inputClass} bg-gray-50`}
            >
              <option>Google Gemini</option>
            </select>
            <p className={hintClass}>Fler leverantörer kommer.</p>
          </div>
          <div>
            <label htmlFor="ai-model" className={labelClass}>
              Textmodell
            </label>
            <select
              id="ai-model"
              value={model}
              onChange={(e) => {
                setModel(e.target.value);
                setSaved(false);
                setTestResult(null);
              }}
              className={`${inputClass} bg-white`}
            >
              <option value="">{defaultModelLabel}</option>
              {GEMINI_TEXT_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ai-key" className={labelClass}>
            API-nyckel
          </label>
          {keyHint ? (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm">
              <KeyRound className="h-4 w-4 text-gray-500" aria-hidden />
              <span>
                Sparad nyckel:{" "}
                <span className="font-mono">{keyHint}</span>
              </span>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => save({ model: model || null, clearKey: true })}
                  className={`${buttonDangerSoft} ${buttonSm} ml-auto`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Ta bort
                </button>
              )}
            </div>
          ) : (
            <p className={`mb-3 text-sm ${mutedText}`}>{noKeyHint}</p>
          )}
          <PasswordInput
            id="ai-key"
            autoComplete="off"
            placeholder={keyHint ? "Ny nyckel ersätter den sparade" : "Klistra in en Gemini API-nyckel"}
            value={apiKey}
            onChange={(e: ChangeEvent<HTMLInputElement>) => {
              setApiKey(e.target.value);
              setSaved(false);
              setTestResult(null);
            }}
          />
          <p className={hintClass}>
            Lagras krypterat och visas aldrig igen. Lämna tomt för att behålla
            nuvarande.
          </p>
        </div>
      </fieldset>

      {canEdit && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={saving} className={buttonPrimary}>
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Spara
            </button>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || saving}
              title="Kontrollerar nyckel och modell utan att spara"
              className={buttonSecondary}
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <PlugZap className="h-4 w-4" />
              )}
              Testa nyckel
            </button>
            {saved && (
              <span
                aria-live="polite"
                className="inline-flex items-center gap-1.5 text-sm text-green-700"
              >
                <Check className="h-4 w-4" />
                Sparat
              </span>
            )}
          </div>
          <div aria-live="polite">
            {testResult?.ok && (
              <p className="inline-flex items-center gap-1.5 text-sm text-green-700">
                <Check className="h-4 w-4 shrink-0" />
                Nyckeln fungerar med {testResult.model}.
                {apiKey && " Glöm inte att spara."}
              </p>
            )}
            {testResult && !testResult.ok && (
              <p className="inline-flex items-start gap-1.5 text-sm text-red-700">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                {testResult.message}
              </p>
            )}
          </div>
        </div>
      )}
    </form>
  );
}
