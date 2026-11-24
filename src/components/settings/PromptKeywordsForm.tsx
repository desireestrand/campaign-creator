"use client";

import { useState, type FormEvent, type KeyboardEvent } from "react";
import { Check, Loader2, Plus, Save, X } from "lucide-react";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SectionTitle from "@/components/ui/SectionTitle";
import { savePromptKeywords } from "@/utils/adminService";
import { MAX_PROMPT_KEYWORDS } from "@/validators/adminValidator";
import {
  buttonPrimary,
  buttonSecondary,
  cardClass,
  cardPad,
  hintClass,
  inputClass,
  mutedText,
} from "@/utils/styles";

export default function PromptKeywordsForm({
  initialKeywords,
}: {
  initialKeywords: string[];
}) {
  const [keywords, setKeywords] = useState(initialKeywords);
  const [saved, setSaved] = useState(initialKeywords);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState("");

  const dirty = JSON.stringify(keywords) !== JSON.stringify(saved);
  const full = keywords.length >= MAX_PROMPT_KEYWORDS;

  function addDraft() {
    const parts = draft
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);
    if (!parts.length) return;
    setKeywords((current) => {
      const next = [...current];
      for (const p of parts) {
        const exists = next.some(
          (k) => k.toLocaleLowerCase("sv") === p.toLocaleLowerCase("sv"),
        );
        if (!exists && next.length < MAX_PROMPT_KEYWORDS) next.push(p);
      }
      return next;
    });
    setDraft("");
    setJustSaved(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addDraft();
    } else if (e.key === "Backspace" && !draft && keywords.length) {
      setKeywords((ks) => ks.slice(0, -1));
    }
  }

  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { settings } = await savePromptKeywords(keywords);
      setKeywords(settings.promptKeywords);
      setSaved(settings.promptKeywords);
      setJustSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte spara");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSave} className={`${cardClass} ${cardPad} space-y-5`}>
      <div className="space-y-1">
        <SectionTitle count={keywords.length}>Dolda nyckelord</SectionTitle>
        <p className={`text-sm ${mutedText}`}>
          Läggs till i alla AI-prompter (nya kampanjer och omskrivningar) för
          alla arbetsytor. Användarna ser dem aldrig, och AI:n väver bara in dem
          där de passar naturligt.
        </p>
      </div>

      <ErrorMessage message={error} />

      {keywords.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Nyckelord">
          {keywords.map((k) => (
            <li
              key={k}
              className="inline-flex items-center gap-1 rounded-full border border-pink-200 bg-pink-50 py-1 pl-3 pr-1 text-sm text-pink-800"
            >
              {k}
              <button
                type="button"
                onClick={() => {
                  setKeywords((ks) => ks.filter((x) => x !== k));
                  setJustSaved(false);
                }}
                aria-label={`Ta bort ${k}`}
                className="rounded-full p-0.5 hover:bg-pink-100"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div>
        <div className="flex gap-2">
          <input
            type="text"
            aria-label="Nytt nyckelord"
            placeholder={full ? "Maxantal nått" : "t.ex. hållbarhet, lokalt"}
            maxLength={80}
            disabled={full}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className={inputClass}
          />
          <button
            type="button"
            onClick={addDraft}
            disabled={!draft.trim() || full}
            className={buttonSecondary}
          >
            <Plus className="h-4 w-4" />
            Lägg till
          </button>
        </div>
        <p className={hintClass}>
          Enter eller komma lägger till. Högst {MAX_PROMPT_KEYWORDS} nyckelord.
        </p>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={!dirty || saving}
          className={buttonPrimary}
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Spara
        </button>
        <span aria-live="polite" className="text-sm">
          {justSaved && !dirty && (
            <span className="inline-flex items-center gap-1.5 text-green-700">
              <Check className="h-4 w-4" />
              Sparat
            </span>
          )}
          {dirty && <span className={mutedText}>Osparade ändringar</span>}
        </span>
      </div>
    </form>
  );
}
