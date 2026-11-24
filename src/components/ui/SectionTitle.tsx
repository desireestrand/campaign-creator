import { sectionTitle, subtleText } from "@/utils/styles";

export default function SectionTitle({ children, count, as: Tag = "h2" }) {
  return (
    <Tag className={sectionTitle}>
      {children}
      {count !== undefined && (
        <span className={`ml-1 font-normal ${subtleText}`}>({count})</span>
      )}
    </Tag>
  );
}
