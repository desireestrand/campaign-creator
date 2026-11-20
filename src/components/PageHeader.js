import { pageTitle } from "@/utils/styles";

export default function PageHeader({ title, action }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className={pageTitle}>{title}</h1>
      {action}
    </div>
  );
}
