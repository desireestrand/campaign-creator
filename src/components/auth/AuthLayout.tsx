import Image from "next/image";
import { rootUrl } from "@/lib/domain";
import type { ReactNode } from "react";
import { cardClass, mutedText } from "@/utils/styles";

export default function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-50 px-4 py-12 text-xs">
      <a
        href={rootUrl("/")}
        className="flex items-center gap-2.5 rounded-lg text-base font-bold tracking-tight text-gray-900"
      >
        <Image
          src="/floda-logo.png"
          alt=""
          width={28}
          height={28}
          className="h-7 w-7 shrink-0"
          priority
        />
        Flöda
      </a>

      <div className={`${cardClass} w-full max-w-md overflow-hidden`}>
        <div className="border-b border-gray-200 px-6 py-4">
          <h1 className="text-base font-semibold text-gray-900">{title}</h1>
          {subtitle && (
            <p className={`mt-0.5 truncate font-mono text-xs ${mutedText}`}>
              {subtitle}
            </p>
          )}
        </div>
        <div className="p-6">{children}</div>
      </div>

      {footer && <div className={`text-xs ${mutedText}`}>{footer}</div>}
    </div>
  );
}
