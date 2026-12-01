import type { ReactNode } from "react";
import TruncatedText from "@/components/ui/TruncatedText";
import { mutedText, textMeta, textPrimary } from "@/utils/styles";

export const userListClass = "divide-y divide-gray-200";

/**
 * One line per person or workspace. Long text is cut with "…" (full text on
 * hover) so the row never wraps and the actions stay on the right.
 */
export default function UserRow({
  email,
  icon,
  badges,
  detail,
  meta,
  actions,
  className = "",
}: {
  email: string;
  icon?: ReactNode;
  badges?: ReactNode;
  /** A string truncates with a hover tooltip; pass a TruncatedText for styling. */
  detail?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={`flex min-h-14 items-center justify-between gap-4 px-6 py-2.5 text-xs ${className}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          aria-hidden
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-gray-50 text-xs font-semibold uppercase text-gray-600"
        >
          {icon ?? email?.[0]}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <TruncatedText text={email} className={`min-w-0 ${textPrimary}`} />
            {badges && (
              <span className="flex shrink-0 items-center gap-1.5">
                {badges}
              </span>
            )}
          </div>
          {(detail || meta) && (
            <div className="mt-0.5 flex min-w-0 items-center gap-2">
              {detail && (
                <div className={`min-w-0 ${mutedText}`}>
                  {typeof detail === "string" ? (
                    <TruncatedText text={detail} />
                  ) : (
                    detail
                  )}
                </div>
              )}
              {detail && meta && (
                <span aria-hidden className="shrink-0 text-gray-300">
                  ·
                </span>
              )}
              {meta && (
                <span className={`shrink-0 whitespace-nowrap ${textMeta}`}>
                  {meta}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex shrink-0 items-center gap-1.5">{actions}</div>
      )}
    </li>
  );
}
