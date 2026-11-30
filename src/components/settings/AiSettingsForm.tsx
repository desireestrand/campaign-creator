"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { Loader2, PlugZap, Sparkles, Trash2 } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import CardHeader from "@/components/ui/CardHeader";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import SaveButton from "@/components/ui/SaveButton";
import Select from "@/components/ui/Select";
import TagInput from "@/components/ui/TagInput";
import { GEMINI_TEXT_MODELS } from "@/lib/ai/models";
import type { AiSettingsInput, AiSettingsView } from "@/validators/aiValidator";
import type { AiTestResult } from "@/lib/ai/provider";
import { MAX_PROMPT_KEYWORDS } from "@/validators/adminValidator";
import { savePromptKeywords } from "@/utils/adminService";
import { parseErrorResponse } from "@/utils/error";
import {
  buttonDangerSoft,
  buttonLg,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardFooter,
  inputSingleClass,
  activeValue,
  mutedText,
} from "@/utils/styles";

interface Props {
  endpoint: string;
  initial: AiSettingsView;
  defaultModelLabel: string;
  noKeyHint: string;
  canEdit?: boolean;
  initialPromptKeywords?: string[];
}

export default function AiSettingsForm({
  endpoint,
  initial,
  defaultModelLabel,
  noKeyHint,
  canEdit = true,
  initialPromptKeywords,
}: Props) {
  const [savedModel, setSavedModel] = useState(initial.model ?? "");
  const [model, setModel] = useState(initial.model ?? "");
  const [keyHint, setKeyHint] = useState(initial.keyHint);
  const [editingKey, setEditingKey] = useState(!initial.keyHint);
  const [apiKey, setApiKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiTestResult | null>(null);
  const [confirmClearKey, setConfirmClearKey] = useState(false);

  const hasKeywords = initialPromptKeywords !== undefined;
  const [keywords, setKeywords] = useState<string[]>(
    initialPromptKeywords ?? [],
  );
  const [savedKeywords, setSavedKeywords] = useState<string[]>(
    initialPromptKeywords ?? [],
  );
  const keywordsDirty =
    hasKeywords && JSON.stringify(keywords) !== JSON.stringify(savedKeywords);

  const isDirty =
    model !== savedModel || apiKey.trim().length > 0 || keywordsDirty;

  async function save(input: AiSettingsInput) {
    setSaving(true);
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

      if (hasKeywords && keywordsDirty) {
        const kwRes = await savePromptKeywords(keywords);
        setKeywords(kwRes.settings.promptKeywords);
        setSavedKeywords(kwRes.settings.promptKeywords);
      }

      const nextModel = settings.model ?? "";
      setSavedModel(nextModel);
      setModel(nextModel);
      setKeyHint(settings.keyHint);
      setEditingKey(!settings.keyHint);
      setApiKey("");
      setConfirmClearKey(false);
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
    <>
      <form
        onSubmit={handleSubmit}
        className={`${cardClass} flex h-full flex-col overflow-hidden text-xs`}
      >
        <CardHeader
          title="AI"
          icon={Sparkles}
          action={
            <>
              <span className={mutedText}>Aktiv:</span>
              <span className={activeValue}>
                {keyHint ? `Egen nyckel ${keyHint}` : noKeyHint}
              </span>
            </>
          }
        />

        <div className="flex-1 divide-y divide-gray-200">
          {error && (
            <div className="px-6 py-4">
              <ErrorMessage message={error} />
            </div>
          )}

          <fieldset
            disabled={!canEdit || saving}
            className="divide-y divide-gray-200"
          >
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <Field label="Leverantör" htmlFor="ai-provider">
                <input
                  id="ai-provider"
                  type="text"
                  disabled
                  value="Google Gemini"
                  className={inputSingleClass}
                />
              </Field>

              <Field label="Textmodell" htmlFor="ai-model">
                <Select
                  id="ai-model"
                  value={model}
                  onChange={(e) => {
                    setModel(e.target.value);
                    setTestResult(null);
                  }}
                >
                  <option value="">{defaultModelLabel}</option>
                  {GEMINI_TEXT_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <Field
              label="API-nyckel"
              htmlFor="ai-key"
              className="p-6"
              aside={
                keyHint && canEdit ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingKey((v) => !v);
                        setApiKey("");
                      }}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      {editingKey ? "Avbryt" : "Byt nyckel"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearKey(true)}
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Ta bort
                    </button>
                  </>
                ) : undefined
              }
            >
              {editingKey && (
                <PasswordInput
                  id="ai-key"
                  autoComplete="off"
                  placeholder="Klistra in din Gemini API-nyckel"
                  value={apiKey}
                  onChange={(e: ChangeEvent<HTMLInputElement>) => {
                    setApiKey(e.target.value);
                    setTestResult(null);
                  }}
                />
              )}
            </Field>

            {hasKeywords && (
              <Field
                label="Dolda nyckelord"
                htmlFor="prompt-keyword-input"
                className="p-6"
                aside={`${keywords.length}/${MAX_PROMPT_KEYWORDS}`}
              >
                <TagInput
                  id="prompt-keyword-input"
                  tags={keywords}
                  onChange={setKeywords}
                  max={MAX_PROMPT_KEYWORDS}
                  placeholder="t.ex. hållbarhet, lokalt…"
                  listLabel="Nyckelord"
                />
              </Field>
            )}
          </fieldset>

          {testResult && (
            <div aria-live="polite" className="px-6 py-4">
              {testResult.ok ? (
                <Notice tone="success">
                  <span className="font-mono">{testResult.model}</span>
                </Notice>
              ) : (
                <Notice tone="error">{testResult.message}</Notice>
              )}
            </div>
          )}
        </div>

        {canEdit && (
          <div className={`mt-auto ${cardFooter}`}>
            <button
              type="button"
              onClick={handleTest}
              disabled={testing || saving}
              className={`${buttonSecondary} ${buttonLg}`}
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <PlugZap className="h-4 w-4" aria-hidden />
              )}
              Testa
            </button>

            <SaveButton saving={saving} dirty={isDirty} />
          </div>
        )}
      </form>

      <ConfirmModal
        isOpen={confirmClearKey}
        title="Ta bort sparad API-nyckel?"
        description="Plattformen återgår till serverns GEMINI_API_KEY."
        confirmText="Ta bort"
        pending={saving}
        onConfirm={() => save({ model: model || null, clearKey: true })}
        onClose={() => setConfirmClearKey(false)}
      />
    </>
  );
}
