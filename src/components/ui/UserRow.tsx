import type { ReactNode } from "react";
import { subtleText } from "@/utils/styles";

export const userListClass = "divide-y";

export function formatDate(iso: string | Date) {
  return new Date(iso).toLocaleDateString("sv-SE", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function UserRow({
  email,
  icon,
  badges,
  meta,
  actions,
  className = "",
}: {
  email: string;
  icon?: ReactNode;
  badges?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3.5 text-sm ${className}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold uppercase text-gray-600"
        >
          {icon ?? email?.[0]}
        </span>
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <span className="truncate font-medium">{email}</span>
            {badges}
          </div>
          {meta && (
            <div
              className={`mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs ${subtleText}`}
            >
              {meta}
            </div>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2">{actions}</div>
      )}
    </li>
  );
}
