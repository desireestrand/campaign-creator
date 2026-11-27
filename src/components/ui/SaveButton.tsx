import { Check, Loader2, Save, type LucideIcon } from "lucide-react";
import { buttonLg, buttonPrimary } from "@/utils/styles";

export default function SaveButton({
  saving,
  dirty,
  disabled = false,
  label = "Spara",
  icon: Icon = Save,
  type = "submit",
  onClick,
  title,
  className = "",
}: {
  saving: boolean;
  dirty: boolean;
  disabled?: boolean;
  label?: string;
  icon?: LucideIcon;
  type?: "submit" | "button";
  onClick?: () => void;
  title?: string;
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      title={title}
      disabled={saving || !dirty || disabled}
      className={`${buttonPrimary} ${buttonLg} ${className}`}
    >
      {saving ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
      ) : dirty ? (
        <Icon className="h-4 w-4" aria-hidden />
      ) : (
        <Check className="h-4 w-4" aria-hidden />
      )}
      <span aria-live="polite">
        {saving ? "Sparar…" : dirty ? label : "Sparat"}
      </span>
    </button>
  );
}
