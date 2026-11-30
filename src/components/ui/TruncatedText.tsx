"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

const GAP = 6;
const EDGE = 8;

interface TooltipPos {
  left: number;
  top: number;
  above: boolean;
  style: CSSProperties;
}

/** Text styles copied from the truncated element so the tooltip matches it. */
function textStyleOf(el: HTMLElement): CSSProperties {
  const cs = window.getComputedStyle(el);
  return {
    fontFamily: cs.fontFamily,
    fontWeight: cs.fontWeight,
    color: cs.color,
    letterSpacing: cs.letterSpacing,
    textDecorationLine: cs.textDecorationLine.includes("line-through")
      ? "line-through"
      : "none",
  };
}

/**
 * Single-line text that truncates with "…". When it is actually cut off,
 * hovering shows the full value in a small popover rendered in a portal,
 * so it is not clipped by overflow-hidden containers such as tables.
 * The popover inherits the font, weight and color of the text it expands.
 */
export default function TruncatedText({
  text,
  className = "",
}: {
  text: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<TooltipPos | null>(null);

  function show() {
    const el = ref.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const rect = el.getBoundingClientRect();
    const above = rect.top > 48;
    setPos({
      left: Math.max(EDGE, rect.left - EDGE),
      top: above ? rect.top - GAP : rect.bottom + GAP,
      above,
      style: textStyleOf(el),
    });
  }

  function hide() {
    setPos(null);
  }

  useEffect(() => {
    if (!pos) return;
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [pos]);

  return (
    <>
      <span
        ref={ref}
        onMouseEnter={show}
        onMouseLeave={hide}
        className={`block truncate ${className}`}
      >
        {text}
      </span>
      {pos &&
        createPortal(
          <div
            role="tooltip"
            style={{
              ...pos.style,
              left: pos.left,
              top: pos.top,
              maxWidth: `min(20rem, calc(100vw - ${pos.left + EDGE}px))`,
            }}
            className={`pointer-events-none fixed z-50 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs break-all shadow-lg ${
              pos.above ? "-translate-y-full" : ""
            }`}
          >
            {text}
          </div>,
          document.body,
        )}
    </>
  );
}
