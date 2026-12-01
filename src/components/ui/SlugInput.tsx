import type { InputHTMLAttributes } from "react";
import { SLUG_INPUT_AFFIX } from "@/lib/domain";
import { inputSingleClass, mutedText } from "@/utils/styles";

const affix = `shrink-0 font-mono text-xs ${mutedText}`;

export default function SlugInput(
  props: Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "className">,
) {
  const { before, after } = SLUG_INPUT_AFFIX;
  return (
    <div className="flex items-center gap-1">
      {before && <span className={affix}>{before}</span>}
      <input
        type="text"
        spellCheck={false}
        autoCapitalize="off"
        {...props}
        className={`${inputSingleClass} min-w-0 font-mono`}
      />
      {after && <span className={affix}>{after}</span>}
    </div>
  );
}
