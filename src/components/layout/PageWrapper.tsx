import { containerClass, mainSpacing } from "@/utils/styles";

export default function PageWrapper({ children, className = "" }) {
  return (
    <main className={`${containerClass} ${mainSpacing} flex-1 ${className}`}>
      {children}
    </main>
  );
}
