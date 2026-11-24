import type { ReactNode } from "react";
import { containerClass, mainSpacing } from "@/utils/styles";

export default function PageWrapper({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <main className={`${containerClass} ${mainSpacing} flex-1 ${className}`}>
      {children}
    </main>
  );
}
