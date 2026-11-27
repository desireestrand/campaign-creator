import type { SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { inputSingleClass } from "@/utils/styles";

export default function Select({
  className = "",
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={`relative ${className}`}>
      <select
        {...props}
        className={`${inputSingleClass} appearance-none pr-8 font-medium`}
      >
        {children}
      </select>
      <ChevronDown
        className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
        aria-hidden
      />
    </div>
  );
}
