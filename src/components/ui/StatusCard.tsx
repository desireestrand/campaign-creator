import type { ComponentType, ReactNode } from "react";
import { cardClass, mutedText } from "@/utils/styles";

interface Props {
  icon?: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}

export default function StatusCard({ icon: Icon, title, children, action }: Props) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-10">
      <div
        className={`${cardClass} flex w-full max-w-md flex-col items-center gap-3 p-6 text-center sm:p-8`}
      >
        {Icon && <Icon className="h-8 w-8 text-gray-400" aria-hidden />}
        <h1 className="text-lg font-semibold text-gray-900">{title}</h1>
        {children && <div className={`text-sm ${mutedText}`}>{children}</div>}
        {action && <div className="pt-2">{action}</div>}
      </div>
    </div>
  );
}
