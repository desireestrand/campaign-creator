import type { ReactNode } from "react";
import { Check, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { iconButton } from "@/utils/styles";

export type OptionKey = "A" | "B";
const KEYS: OptionKey[] = ["A", "B"];

function OptionCard({
  label,
  selected,
  empty,
  selectableWhenEmpty = false,
  busy,
  disabled,
  onSelect,
  onCreate,
  regenerateLabel,
  children,
}: {
  label: string;
  selected: boolean;
  empty: boolean;
  selectableWhenEmpty?: boolean;
  busy: boolean;
  disabled?: boolean;
  onSelect: () => void;
  onCreate?: () => void;
  regenerateLabel: string;
  children: ReactNode;
}) {
  const canSelectEmpty = empty && selectableWhenEmpty;

  return (
    <div
      className={`relative overflow-hidden rounded-lg border bg-white transition-colors ${
        selected
          ? "border-pink-600 ring-1 ring-pink-600"
          : empty
            ? "border-dashed border-gray-300 hover:border-pink-300"
            : "border-gray-200 hover:border-gray-300"
      }`}
    >
      <div className="flex h-full w-full flex-col">
        {empty && !canSelectEmpty ? (
          <button
            type="button"
            onClick={onCreate}
            disabled={busy || disabled || !onCreate}
            className="flex flex-1 flex-col items-stretch justify-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-600 disabled:cursor-not-allowed"
          >
            <div className="w-full flex-1">{children}</div>
            <div className="flex h-8 w-full shrink-0 items-center justify-between gap-2 border-t border-gray-100 bg-white px-2.5">
              <span className="text-xs font-semibold text-gray-900">
                {label}
              </span>
            </div>
          </button>
        ) : (
          <>
            <button
              type="button"
              onClick={empty ? onCreate : onSelect}
              disabled={busy || disabled || (empty && !onCreate)}
              aria-pressed={empty ? undefined : selected}
              className="flex w-full flex-1 flex-col items-stretch justify-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-600 disabled:cursor-not-allowed"
            >
              {children}
            </button>

            <button
              type="button"
              onClick={onSelect}
              disabled={busy || disabled}
              aria-pressed={selected}
              className={`flex h-8 w-full shrink-0 items-center justify-between gap-2 border-t px-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-600 disabled:cursor-not-allowed ${
                selected
                  ? "border-pink-200 bg-pink-50 text-pink-700"
                  : "border-gray-100 bg-white text-gray-900 hover:bg-gray-50"
              }`}
            >
              <span className="text-xs font-semibold">{label}</span>
              {selected && (
                <Check className="h-3.5 w-3.5 text-pink-600" aria-hidden />
              )}
            </button>
          </>
        )}
      </div>

      {!empty && onCreate && (
        <button
          type="button"
          onClick={onCreate}
          disabled={busy || disabled}
          title={regenerateLabel}
          aria-label={regenerateLabel}
          className={`${iconButton} absolute top-1.5 right-1.5 h-7! w-7! border border-gray-200 bg-white/90 shadow-2xs backdrop-blur-xs`}
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" aria-hidden />
          )}
        </button>
      )}
    </div>
  );
}

function CreatePrompt({ busy, label }: { busy: boolean; label: string }) {
  return (
    <span className="flex h-full min-h-20 w-full flex-col items-center justify-center gap-1 p-3 text-center text-xs font-medium text-pink-600">
      {busy ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : (
        <Sparkles className="h-4 w-4" aria-hidden />
      )}
      {busy ? "Skapar…" : label}
    </span>
  );
}

export interface TextOption {
  headline?: string | null;
  bodyText?: string | null;
}

export function TextOptions({
  options,
  value,
  busyKey,
  disabled,
  onSelect,
  onCreate,
}: {
  options: Partial<Record<OptionKey, TextOption>>;
  value: OptionKey;
  busyKey: OptionKey | null;
  disabled?: boolean;
  onSelect: (key: OptionKey) => void;
  onCreate: (key: OptionKey) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Textalternativ"
      className="grid grid-cols-2 gap-2.5"
    >
      {KEYS.map((key) => {
        const option = options[key];
        const busy = busyKey === key;
        return (
          <OptionCard
            key={key}
            label={`Text ${key}`}
            selected={value === key && !!option}
            empty={!option}
            busy={busy}
            disabled={disabled || busyKey !== null}
            onSelect={() => onSelect(key)}
            onCreate={() => onCreate(key)}
            regenerateLabel={`Skriv en ny Text ${key} med AI`}
          >
            {option ? (
              <span className="line-clamp-4 block min-h-20 w-full p-2.5 text-left text-xs leading-relaxed text-gray-700">
                {option.headline && (
                  <strong className="font-semibold text-gray-900">
                    {option.headline}{" "}
                  </strong>
                )}
                {option.bodyText}
              </span>
            ) : (
              <CreatePrompt busy={busy} label="Skapa med AI" />
            )}
          </OptionCard>
        );
      })}
    </div>
  );
}

export function ImageOptions({
  images,
  value,
  busyKey,
  disabled,
  onSelect,
  onCreate,
}: {
  images: Record<OptionKey, string | null>;
  value: OptionKey;
  busyKey: OptionKey | null;
  disabled?: boolean;
  onSelect: (key: OptionKey) => void;
  onCreate: (key: OptionKey) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Bildalternativ"
      className="grid grid-cols-2 gap-2.5"
    >
      {KEYS.map((key) => {
        const url = images[key];
        const busy = busyKey === key;
        return (
          <OptionCard
            key={key}
            label={`Bild ${key}`}
            selected={value === key}
            empty={!url}
            selectableWhenEmpty
            busy={busy}
            disabled={disabled || busyKey !== null}
            onSelect={() => onSelect(key)}
            onCreate={() => onCreate(key)}
            regenerateLabel={`Generera en ny Bild ${key}`}
          >
            <span className="block aspect-video w-full bg-gray-100">
              {url ? (
                // eslint-disable-next-line @next/next/no-img-element -- user-supplied URLs of unknown origin
                <img
                  src={url}
                  alt={`Bild ${key}`}
                  className="h-full w-full object-cover"
                />
              ) : (
                <CreatePrompt busy={busy} label="Generera med AI" />
              )}
            </span>
          </OptionCard>
        );
      })}
    </div>
  );
}
