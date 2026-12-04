import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  cardHeader,
  cardHeaderTitle,
  cardIcon,
  subtleText,
} from "@/utils/styles";

export default function CardHeader({
  title,
  icon: Icon,
  meta,
  count,
  action,
}: {
  title: string;
  icon?: LucideIcon;
  /** Muted text after the title, e.g. a date. */
  meta?: string;
  count?: number;
  action?: ReactNode;
}) {
  return (
    <div className={cardHeader}>
      <div className="flex min-w-0 items-center gap-2.5">
        {Icon && (
          <div className={cardIcon}>
            <Icon className="h-3.5 w-3.5" aria-hidden />
          </div>
        )}
        <h2 className={`truncate ${cardHeaderTitle}`}>
          {title}
          {count !== undefined && (
            <span className={`ml-1 font-normal ${subtleText}`}>({count})</span>
          )}
          {meta && (
            <span className={`ml-1.5 font-normal ${subtleText}`}>· {meta}</span>
          )}
        </h2>
      </div>
      {action && (
        <div className="flex shrink-0 items-center gap-2">{action}</div>
      )}
    </div>
  );
}
