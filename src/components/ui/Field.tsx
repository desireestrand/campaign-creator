import type { ReactNode } from "react";
import { fieldLabel, mutedText } from "@/utils/styles";

export default function Field({
  label,
  htmlFor,
  aside,
  optional = false,
  className = "",
  children,
}: {
  label: ReactNode;
  htmlFor?: string;
  aside?: ReactNode;
  optional?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const LabelTag = htmlFor ? "label" : "span";
  return (
    <div className={`space-y-1.5 ${className}`}>
      {/* Wraps so wide actions in `aside` drop below the label on mobile. */}
      <div className="flex min-h-5 flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
        <LabelTag htmlFor={htmlFor} className={fieldLabel}>
          {label}
          {optional && (
            <span className={`font-normal ${mutedText}`}> (valfri)</span>
          )}
        </LabelTag>
        {aside !== undefined && (
          <div
            className={`flex items-center gap-1.5 tabular-nums ${mutedText}`}
          >
            {aside}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

export function CharCount({ value, max }: { value: number; max: number }) {
  return (
    <span className={value > max ? "font-semibold text-red-600" : undefined}>
      {value}/{max}
    </span>
  );
}
