import type { ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  Clock,
  Info,
  X,
  type LucideIcon,
} from "lucide-react";

const TONES = {
  error: {
    icon: AlertTriangle,
    className: "border-red-100 bg-red-50 text-red-700",
  },
  warning: {
    icon: Clock,
    className: "border-amber-100 bg-amber-50 text-amber-800",
  },
  success: {
    icon: Check,
    className: "border-green-100 bg-green-50 text-green-700",
  },
  info: { icon: Info, className: "border-pink-100 bg-pink-50 text-pink-900" },
} as const;

export default function Notice({
  tone,
  icon,
  className = "",
  onDismiss,
  children,
}: {
  tone: keyof typeof TONES;
  icon?: LucideIcon;
  className?: string;
  onDismiss?: () => void;
  children: ReactNode;
}) {
  const Icon = icon ?? TONES[tone].icon;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${TONES[tone].className} ${className}`}
    >
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">{children}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Stäng"
          className="-my-1 -mr-1.5 shrink-0 rounded-md p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100"
        >
          <X className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
    </div>
  );
}
