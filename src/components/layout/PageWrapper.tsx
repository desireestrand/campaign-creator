import type { ReactNode } from "react";
import { mainSpacing } from "@/utils/styles";

const WIDTHS = {
  narrow: "max-w-2xl",
  default: "max-w-4xl",
  wide: "max-w-5xl",
  full: "max-w-7xl",
} as const;

export type PageWidth = keyof typeof WIDTHS;

export default function PageWrapper({
  width = "default",
  children,
}: {
  width?: PageWidth;
  children: ReactNode;
}) {
  return (
    <main
      className={`mx-auto w-full flex-1 px-4 sm:px-6 ${WIDTHS[width]} ${mainSpacing}`}
    >
      {children}
    </main>
  );
}
