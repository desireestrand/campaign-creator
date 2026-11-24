import Image from "next/image";
import { rootUrl } from "@/lib/domain";
import type { ReactNode } from "react";
import { cardClass, pageTitle } from "@/utils/styles";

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
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-50 px-4 py-10 sm:gap-8 sm:py-16">
      <a
        href={rootUrl("/")}
        className="flex items-center gap-2.5 rounded-md text-lg font-bold"
      >
        <Image
          src="/floda-logo.png"
          alt=""
          width={32}
          height={32}
          className="h-8 w-8 shrink-0"
          preload
        />
        Flöda
      </a>

      <div className={`${cardClass} w-full max-w-md space-y-6 p-6 sm:p-8`}>
        <div className="space-y-1.5">
          <h1 className={pageTitle}>{title}</h1>
          {subtitle && (
            <p className="truncate font-mono text-sm text-gray-500">
              {subtitle}
            </p>
          )}
        </div>
        {children}
      </div>

      {footer && <div className="text-sm text-gray-500">{footer}</div>}
    </div>
  );
}
