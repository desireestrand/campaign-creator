import type { ReactNode } from "react";
import { mutedText, pageTitle, subtleText } from "@/utils/styles";

interface Props {
  title: string;
  count?: number;
  badge?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}

export default function PageHeader({
  title,
  count,
  badge,
  description,
  action,
}: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h1 className={pageTitle}>
            {title}
            {count !== undefined && (
              <span className={`ml-1.5 font-normal ${subtleText}`}>
                ({count})
              </span>
            )}
          </h1>
          {badge}
        </div>
        {description && (
          <p className={`max-w-2xl text-xs ${mutedText}`}>{description}</p>
        )}
      </div>
      {action && (
        <div className="flex shrink-0 items-center gap-2">{action}</div>
      )}
    </div>
  );
}
