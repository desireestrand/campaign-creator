"use client";

import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { iconButton, mutedText } from "@/utils/styles";

export default function Drawer({
  title,
  subtitle,
  badges,
  actions,
  footer,
  onClose,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  badges?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/25"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex h-full w-full max-w-xl flex-col border-l border-gray-200 bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="truncate text-base font-semibold text-gray-900">
                {title}
              </h2>
              {badges}
            </div>
            {subtitle && (
              <p className={`mt-0.5 truncate text-xs ${mutedText}`}>
                {subtitle}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Stäng"
              className={iconButton}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
          {children}
        </div>

        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-gray-200 bg-gray-50 px-6 py-3.5">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}

export function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 px-3.5 py-2">
      <span className={mutedText}>{label}</span>
      <div className="flex min-w-0 items-center gap-2 font-medium text-gray-900">
        {children}
      </div>
    </div>
  );
}

export function DrawerSection({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold text-gray-900">
        {title}
        {count !== undefined && (
          <span className="ml-1 font-normal text-gray-500">({count})</span>
        )}
      </h3>
      {children}
    </section>
  );
}
