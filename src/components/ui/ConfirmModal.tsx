"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, Trash2 } from "lucide-react";
import {
  buttonDanger,
  buttonLg,
  buttonPrimary,
  buttonSecondary,
  cardClass,
  mutedText,
} from "@/utils/styles";

export default function ConfirmModal({
  isOpen,
  title,
  description,
  confirmText = "Bekräfta",
  cancelText = "Avbryt",
  variant = "danger",
  pending = false,
  confirmDisabled = false,
  size = "md",
  children,
  onConfirm,
  onClose,
}: {
  size?: "md" | "lg";
  isOpen: boolean;
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "primary";
  pending?: boolean;
  confirmDisabled?: boolean;
  children?: ReactNode;
  onConfirm: () => void;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  const danger = variant === "danger";
  const Icon = danger ? Trash2 : Check;

  return createPortal(
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !pending) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className={`${cardClass} w-full ${size === "lg" ? "max-w-2xl" : "max-w-md"} overflow-hidden text-xs shadow-xl`}
      >
        <div className="space-y-4 p-6">
          <div className="space-y-1.5">
            <h2
              id="confirm-title"
              className="text-base font-semibold text-gray-900"
            >
              {title}
            </h2>
            {description && (
              <p className={`leading-relaxed ${mutedText}`}>{description}</p>
            )}
          </div>

          {children}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-gray-200 bg-gray-50 px-6 py-3.5 sm:flex-row sm:justify-end">
          {cancelText && (
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className={`${buttonSecondary} ${buttonLg}`}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            disabled={pending || confirmDisabled}
            onClick={onConfirm}
            className={`${danger ? buttonDanger : buttonPrimary} ${buttonLg}`}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Icon className="h-4 w-4" aria-hidden />
            )}
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
