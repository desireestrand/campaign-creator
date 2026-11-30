import "server-only";

import type { CssStyleRule } from "./cssRules";

export const PX_PER_EM = 16;

export const BUTTON_HINT =
  /(?:^|[\s>,~+(])button(?:[\s.:#[)]|$)|\bbtns?\b|\bbuttons?\b|\bcta\b|\[type=["']?(?:submit|button)/;
export const INPUT_HINT =
  /(?:^|[\s>,~+(])(?:input|textarea|select)(?:[\s.:#[)]|$)|\binputs?\b|\btextareas?\b|\bfields?\b|form-control|form-input/;
export const LABEL_HINT =
  /(?:^|[\s>,~+(])label(?:[\s.:#[)]|$)|\blabels?\b|form-label|field-label|control-label/;
export const HEADING_HINT =
  /(?:^|[\s>,~+])h[1-6](?:[\s.:#[]|$)|title|heading|display|hero/;
export const H1_HINT = /(?:^|[\s>,~+])h1(?:[\s.:#[]|$)/;
export const BODY_HINT =
  /(?:^|[\s>,~+])(?:body|p)(?:[\s.:#[]|$)|paragraph|prose/;

export const PSEUDO_STATE =
  /::|:(?:hover|focus|focus-visible|focus-within|active|disabled|checked|invalid|valid|visited|target|placeholder-shown)\b/;

export function subjectSelector(selector: string): string {
  let depth = 0;
  let start = 0;
  for (let i = 0; i < selector.length; i += 1) {
    const char = selector[i]!;
    if (char === "(" || char === "[") {
      depth += 1;
    } else if (char === ")" || char === "]") {
      depth = Math.max(0, depth - 1);
    } else if (depth === 0 && /[\s>+~]/.test(char)) {
      start = i + 1;
    }
  }
  return selector.slice(start);
}

export const CANONICAL_BUTTON =
  /^(?:button|\.(?:buttons|button|btns|btn|cta)|\[type=["']?(?:submit|button)["']?\])(?:[:.[]|$)/;
export const CANONICAL_INPUT =
  /^(?:input|textarea|select|\.(?:inputs|input|textareas|textarea|select|fields|field|form-input|form-control|form-field))(?:[:.[]|$)/;
export const CANONICAL_LABEL =
  /^(?:label|\.(?:labels|label|form-label|field-label|control-label))(?:[:.[]|$)/;
export const CANONICAL_HEADING = /^h[1-6](?:[:.[]|$)/;
export const CANONICAL_H1 = /^h1(?:[:.[]|$)/;
export const CANONICAL_BODY = /^(?:body|p)(?:[:.[]|$)/;

export function matchesControl(
  hint: RegExp,
  selectors: string[],
  requireUnqualified = false,
): boolean {
  return selectors.some((selector) => {
    const lower = selector.toLowerCase();
    if (PSEUDO_STATE.test(lower)) {
      return false;
    }
    const subject = subjectSelector(lower);
    if (requireUnqualified && subject !== lower.trim()) {
      return false;
    }
    return hint.test(subject);
  });
}

export function splitTokens(value: string): string[] {
  const tokens: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of value) {
    if (char === "(") {
      depth += 1;
    } else if (char === ")") {
      depth = Math.max(0, depth - 1);
    }
    if (depth === 0 && /\s/.test(char)) {
      if (current) {
        tokens.push(current);
        current = "";
      }
    } else {
      current += char;
    }
  }
  if (current) {
    tokens.push(current);
  }
  return tokens;
}

const MIN_ROOT_PX = 8;
const MAX_ROOT_PX = 24;

export function rootFontSizePx(styleRules: CssStyleRule[]): number {
  let root = PX_PER_EM;
  for (const rule of styleRules) {
    const isRoot = rule.selectors.some((selector) => {
      const subject = selector.trim().toLowerCase();
      return subject === "html" || subject === ":root";
    });
    if (!isRoot) {
      continue;
    }
    const declared = rule.declarations.find(
      (d) => d.property === "font-size",
    )?.value;
    if (!declared) {
      continue;
    }
    const token = splitTokens(declared)[0] ?? "";
    const percent = /^(\d+(?:\.\d+)?)%$/.exec(token);
    const px = percent
      ? (Number.parseFloat(percent[1]!) / 100) * PX_PER_EM
      : toPx(token);
    if (px !== null && px >= MIN_ROOT_PX && px <= MAX_ROOT_PX) {
      root = px;
    }
  }
  return root;
}

export function toPx(token: string, rootPx: number = PX_PER_EM): number | null {
  const match = /^(-?(?:\d+(?:\.\d*)?|\.\d+))(px|rem|em|pt)?$/.exec(token);
  if (!match) {
    return token.trimStart().slice(0, 5).toLowerCase() === "calc("
      ? evalCalc(token.trim(), rootPx)
      : null;
  }
  const value = Number.parseFloat(match[1]!);
  if (!Number.isFinite(value)) {
    return null;
  }
  switch (match[2]) {
    case "px":
      return value;
    case "rem":
      return value * rootPx;
    case "em":
      return value * PX_PER_EM;
    case "pt":
      return value * (4 / 3);
    default:
      return value === 0 ? 0 : null;
  }
}

type CalcToken = { kind: "num"; value: number } | { kind: "op"; value: string };

function tokenizeCalc(source: string, rootPx: number): CalcToken[] | null {
  const tokens: CalcToken[] = [];
  let index = 0;
  while (index < source.length) {
    const char = source[index]!;
    if (/\s/.test(char)) {
      index += 1;
      continue;
    }
    if ("()+-*/".includes(char)) {
      tokens.push({ kind: "op", value: char });
      index += 1;
      continue;
    }
    const rest = source.slice(index);
    const fn = /^([a-z][\w-]*)\(/i.exec(rest);
    if (fn) {
      if (fn[1]!.toLowerCase() !== "calc") {
        return null;
      }
      tokens.push({ kind: "op", value: "(" });
      index += fn[0]!.length;
      continue;
    }
    const num = /^(\d+(?:\.\d*)?|\.\d+)([a-z%]*)/i.exec(rest);
    if (!num) {
      return null;
    }
    const raw = Number.parseFloat(num[1]!);
    const unit = num[2]!.toLowerCase();
    let value: number;
    if (unit === "" || unit === "px") {
      value = raw;
    } else if (unit === "rem") {
      value = raw * rootPx;
    } else if (unit === "em") {
      value = raw * PX_PER_EM;
    } else if (unit === "pt") {
      value = raw * (4 / 3);
    } else {
      return null;
    }
    tokens.push({ kind: "num", value });
    index += num[0]!.length;
  }
  return tokens;
}

export function evalCalc(
  expression: string,
  rootPx: number = PX_PER_EM,
): number | null {
  const tokens = tokenizeCalc(expression, rootPx);
  if (!tokens || tokens.length === 0) {
    return null;
  }
  let position = 0;
  const peek = (): CalcToken | undefined => tokens[position];

  function factor(): number | null {
    const token = peek();
    if (!token) {
      return null;
    }
    if (token.kind === "op" && (token.value === "-" || token.value === "+")) {
      position += 1;
      const inner = factor();
      return inner === null ? null : token.value === "-" ? -inner : inner;
    }
    if (token.kind === "num") {
      position += 1;
      return token.value;
    }
    if (token.value === "(") {
      position += 1;
      const inner = expr();
      const close = peek();
      if (inner === null || close?.kind !== "op" || close.value !== ")") {
        return null;
      }
      position += 1;
      return inner;
    }
    return null;
  }

  function term(): number | null {
    let left = factor();
    while (left !== null) {
      const token = peek();
      if (
        token?.kind !== "op" ||
        (token.value !== "*" && token.value !== "/")
      ) {
        return left;
      }
      position += 1;
      const right = factor();
      if (right === null || (token.value === "/" && right === 0)) {
        return null;
      }
      left = token.value === "*" ? left * right : left / right;
    }
    return null;
  }

  function expr(): number | null {
    let left = term();
    while (left !== null) {
      const token = peek();
      if (
        token?.kind !== "op" ||
        (token.value !== "+" && token.value !== "-")
      ) {
        return left;
      }
      position += 1;
      const right = term();
      if (right === null) {
        return null;
      }
      left = token.value === "+" ? left + right : left - right;
    }
    return null;
  }

  const value = expr();
  return value !== null && position === tokens.length && Number.isFinite(value)
    ? value
    : null;
}

export type Tally<T> = Map<T, number>;

export function bump<T>(tally: Tally<T>, value: T): void {
  tally.set(value, (tally.get(value) ?? 0) + 1);
}

export function mode<T>(tally: Tally<T>): T | null {
  let best: T | null = null;
  let bestCount = 0;
  for (const [value, count] of tally) {
    if (count > bestCount) {
      best = value;
      bestCount = count;
    }
  }
  return best;
}
