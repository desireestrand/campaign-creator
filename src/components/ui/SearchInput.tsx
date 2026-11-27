import { Search } from "lucide-react";
import { inputSingleClass } from "@/utils/styles";

export default function SearchInput({
  value,
  onChange,
  placeholder,
  label,
  className = "sm:w-72",
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label?: string;
  className?: string;
}) {
  return (
    <div className={`relative ${className}`}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-gray-400"
        aria-hidden
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        className={`${inputSingleClass} pl-8.5`}
      />
    </div>
  );
}
