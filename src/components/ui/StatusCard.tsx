import type { ComponentType, ReactNode } from "react";
import { cardClass, iconTile, mutedText } from "@/utils/styles";

interface Props {
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

export default function StatusCard({
  icon: Icon,
  title,
  children,
  action,
}: Props) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div
        className={`${cardClass} flex w-full max-w-md flex-col items-center gap-3 p-6 text-center sm:p-8`}
      >
        {Icon && (
          <div className={iconTile}>
            <Icon className="h-5 w-5" aria-hidden />
          </div>
        )}
        <h1 className="text-base font-semibold text-gray-900">{title}</h1>
        {children && <div className={`text-xs ${mutedText}`}>{children}</div>}
        {action && <div className="pt-1">{action}</div>}
      </div>
    </div>
  );
}
