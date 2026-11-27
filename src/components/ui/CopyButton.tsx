"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Check, Copy, type LucideIcon } from "lucide-react";
import { copyText } from "@/utils/clipboard";
import { buttonPrimary, buttonSecondary, buttonSm } from "@/utils/styles";

type CopyState = "idle" | "copied" | "error";

export default function CopyButton({
  text,
  label = "Kopiera",
  icon: Icon = Copy,
  primary = false,
  className = "",
}: {
  text: string | (() => string);
  label?: string;
  icon?: LucideIcon;
  primary?: boolean;
  className?: string;
}) {
  const [state, setState] = useState<CopyState>("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(t);
  }, [state]);

  async function handleClick() {
    const ok = await copyText(typeof text === "function" ? text() : text);
    setState(ok ? "copied" : "error");
  }

  const StateIcon =
    state === "copied" ? Check : state === "error" ? AlertTriangle : Icon;

  return (
    <button
      type="button"
      onClick={handleClick}
      className={`${primary ? buttonPrimary : buttonSecondary} ${buttonSm} ${className}`}
    >
      <StateIcon
        className={`h-3.5 w-3.5 ${
          !primary && state === "copied"
            ? "text-green-600"
            : !primary && state === "error"
              ? "text-red-600"
              : ""
        }`}
        aria-hidden
      />
      <span aria-live="polite">
        {state === "copied"
          ? "Kopierat"
          : state === "error"
            ? "Misslyckades"
            : label}
      </span>
    </button>
  );
}
