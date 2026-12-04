"use client";

import { useState, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { buttonSecondary, inputSingleClass } from "@/utils/styles";

export default function TagInput({
  id,
  tags,
  onChange,
  max,
  placeholder,
  listLabel,
  tagsBelow = false,
  showCount = false,
}: {
  id: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  max?: number;
  placeholder: string;
  listLabel: string;
  /** Show the chips under the input, keeping the input level with fields beside it. */
  tagsBelow?: boolean;
  /** Show "n/max" above the end of the input, in the field label row. Use with tagsBelow. */
  showCount?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const full = max !== undefined && tags.length >= max;
  const counted = showCount && max !== undefined;

  function add() {
    const next = [...tags];
    for (const part of draft.split(",").map((p) => p.trim())) {
      if (!part || (max !== undefined && next.length >= max)) continue;
      const exists = next.some(
        (t) => t.toLocaleLowerCase("sv") === part.toLocaleLowerCase("sv"),
      );
      if (!exists) next.push(part);
    }
    setDraft("");
    if (next.length !== tags.length) onChange(next);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      add();
    } else if (e.key === "Backspace" && !draft && tags.length) {
      onChange(tags.slice(0, -1));
    }
  }

  const tagList = tags.length > 0 && (
    <ul className="flex flex-wrap gap-1.5" aria-label={listLabel}>
      {tags.map((tag) => (
        <li
          key={tag}
          className="inline-flex items-center gap-1 rounded-full border border-pink-100 bg-pink-50 py-0.5 pr-1 pl-2.5 text-xs font-medium text-pink-700"
        >
          <span>{tag}</span>
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            aria-label={`Ta bort ${tag}`}
            className="rounded-full p-0.5 text-pink-600 transition hover:bg-pink-100"
          >
            <X className="h-3 w-3" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="space-y-2">
      {!tagsBelow && tagList}

      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id={id}
            type="text"
            maxLength={80}
            placeholder={placeholder}
            disabled={full}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            className={inputSingleClass}
          />
          {counted && (
            <span
              aria-live="polite"
              className="pointer-events-none absolute right-0 bottom-full mb-1.5 flex h-5 items-center text-xs tabular-nums text-gray-500"
            >
              {tags.length}/{max}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={add}
          disabled={!draft.trim() || full}
          className={buttonSecondary}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden />
          Lägg till
        </button>
      </div>
      {tagsBelow && tagList}
    </div>
  );
}
