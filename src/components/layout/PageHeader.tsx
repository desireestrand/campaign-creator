import type { ReactNode } from "react";
import { pageTitle } from "@/utils/styles";

interface Props {
  title: string;
  action?: ReactNode;
}

export default function PageHeader({ title, action }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className={pageTitle}>{title}</h1>
      {action}
    </div>
  );
}
