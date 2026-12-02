import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export interface Segment<T extends string> {
  value: T;
  label: ReactNode;
  icon?: LucideIcon;
  count?: number;
  title?: string;
  disabled?: boolean;
}

export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  label,
  fullWidth = false,
  className = "",
}: {
  options: Segment<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  fullWidth?: boolean;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      style={
        fullWidth
          ? { gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }
          : undefined
      }
      className={`${
        fullWidth
          ? "grid"
          : "inline-flex max-w-full flex-nowrap overflow-x-auto sm:flex-wrap"
      } min-h-9 items-center gap-0.5 rounded-lg border border-gray-200 bg-white p-1 ${className}`}
    >
      {options.map((o) => {
        const active = o.value === value;
        const Icon = o.icon;
        return (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={active}
            title={o.title}
            disabled={o.disabled}
            className={`inline-flex h-7 items-center justify-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition disabled:opacity-40 ${
              active
                ? "bg-pink-50 text-pink-700"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            {Icon && <Icon className="h-3.5 w-3.5" aria-hidden />}
            {o.label}
            {o.count !== undefined && (
              <span
                className={`tabular-nums ${
                  active ? "text-pink-600/80" : "text-gray-400"
                }`}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
