import type { ReactNode } from "react";
import { sectionTitle, subtleText } from "@/utils/styles";

interface Props {
  children: ReactNode;
  count?: number;
  as?: "h2" | "h3" | "h4";
}

export default function SectionTitle({ children, count, as: Tag = "h2" }: Props) {
  return (
    <Tag className={sectionTitle}>
      {children}
      {count !== undefined && (
        <span className={`ml-1 font-normal ${subtleText}`}>({count})</span>
      )}
    </Tag>
  );
}
