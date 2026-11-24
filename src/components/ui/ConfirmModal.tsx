"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Check, Loader2, Trash2 } from "lucide-react";
import {
  buttonDanger,
  buttonPrimary,
  buttonSecondary,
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
  children,
  onConfirm,
  onClose,
}: {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        className="w-full max-w-md space-y-5 rounded-xl border border-gray-200 bg-white p-6"
      >
        <div className="space-y-1.5">
          <h2
            id="confirm-title"
            className="text-lg font-semibold text-gray-900"
          >
            {title}
          </h2>
          {description && (
            <p className={`text-sm ${mutedText}`}>{description}</p>
          )}
        </div>

        {children}

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          {cancelText && (
            <button
              type="button"
              onClick={onClose}
              disabled={pending}
              className={buttonSecondary}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            disabled={pending || confirmDisabled}
            onClick={onConfirm}
            className={danger ? buttonDanger : buttonPrimary}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Icon className="h-4 w-4" />
            )}
            {confirmText}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
