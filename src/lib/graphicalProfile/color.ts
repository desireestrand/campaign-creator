import type { ColorRole, ProfileColor } from "./types";

type Rgb = { r: number; g: number; b: number };

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  silver: "#c0c0c0",
  gray: "#808080",
  grey: "#808080",
  white: "#ffffff",
  maroon: "#800000",
  red: "#ff0000",
  purple: "#800080",
  fuchsia: "#ff00ff",
  magenta: "#ff00ff",
  green: "#008000",
  lime: "#00ff00",
  olive: "#808000",
  yellow: "#ffff00",
  navy: "#000080",
  blue: "#0000ff",
  teal: "#008080",
  aqua: "#00ffff",
  cyan: "#00ffff",
  orange: "#ffa500",
  pink: "#ffc0cb",
  gold: "#ffd700",
  indigo: "#4b0082",
  violet: "#ee82ee",
  brown: "#a52a2a",
  beige: "#f5f5dc",
  ivory: "#fffff0",
  crimson: "#dc143c",
  coral: "#ff7f50",
  salmon: "#fa8072",
  khaki: "#f0e68c",
  turquoise: "#40e0d0",
};

const NON_COLOR_KEYWORDS = new Set([
  "transparent",
  "currentcolor",
  "inherit",
  "initial",
  "unset",
  "none",
  "revert",
]);

const clampByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
const toHex2 = (n: number) => clampByte(n).toString(16).padStart(2, "0");
const rgbToHex = ({ r, g, b }: Rgb) => `#${toHex2(r)}${toHex2(g)}${toHex2(b)}`;

function hueSextant(
  hue: number,
  chroma: number,
  secondary: number,
): [number, number, number] {
  if (hue < 1) {
    return [chroma, secondary, 0];
  }
  if (hue < 2) {
    return [secondary, chroma, 0];
  }
  if (hue < 3) {
    return [0, chroma, secondary];
  }
  if (hue < 4) {
    return [0, secondary, chroma];
  }
  if (hue < 5) {
    return [secondary, 0, chroma];
  }
  return [chroma, 0, secondary];
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const saturationRatio = s / 100;
  const lightness = l / 100;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturationRatio;
  const hue = (((h % 360) + 360) % 360) / 60;
  const secondary = chroma * (1 - Math.abs((hue % 2) - 1));
  const lightnessOffset = lightness - chroma / 2;

  const [r, g, b] = hueSextant(hue, chroma, secondary);
  return {
    r: (r + lightnessOffset) * 255,
    g: (g + lightnessOffset) * 255,
    b: (b + lightnessOffset) * 255,
  };
}

function parseHex(value: string): string | null {
  const hex = value.slice(1);
  if (/^[0-9a-f]{3,4}$/i.test(hex)) {
    const [r, g, b, a = "f"] = hex.split("");
    if (a === "0") {
      return null;
    }
    return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
  }
  if (/^[0-9a-f]{6}(?:[0-9a-f]{2})?$/i.test(hex)) {
    if (hex.length === 8 && hex.slice(6) === "00") {
      return null;
    }
    return `#${hex.slice(0, 6)}`.toLowerCase();
  }
  return null;
}

function channel(token: string): number {
  return token.endsWith("%")
    ? (Number.parseFloat(token) / 100) * 255
    : Number.parseFloat(token);
}

function isTransparentAlpha(alpha: string | undefined): boolean {
  return alpha !== undefined && Number.parseFloat(alpha) === 0;
}

function parseFunctional(value: string): string | null {
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(value);
  if (rgb) {
    const [r, g, b, a] = rgb[1]!.split(/[,/\s]+/).filter(Boolean);
    if (
      r === undefined ||
      g === undefined ||
      b === undefined ||
      isTransparentAlpha(a)
    ) {
      return null;
    }
    const parsed = { r: channel(r), g: channel(g), b: channel(b) };
    if (
      !Number.isFinite(parsed.r) ||
      !Number.isFinite(parsed.g) ||
      !Number.isFinite(parsed.b)
    ) {
      return null;
    }
    return rgbToHex(parsed);
  }

  const hsl = /^hsla?\(([^)]+)\)$/i.exec(value);
  if (hsl) {
    const [h, s, l, a] = hsl[1]!.split(/[,/\s]+/).filter(Boolean);
    if (
      h === undefined ||
      s === undefined ||
      l === undefined ||
      isTransparentAlpha(a)
    ) {
      return null;
    }
    const [hn, sn, ln] = [
      Number.parseFloat(h),
      Number.parseFloat(s),
      Number.parseFloat(l),
    ];
    if (!Number.isFinite(hn) || !Number.isFinite(sn) || !Number.isFinite(ln)) {
      return null;
    }
    return rgbToHex(hslToRgb(hn, sn, ln));
  }

  return null;
}

function oklabComponent(token: string, percentScale: number): number {
  if (token === "none") {
    return 0;
  }
  return token.endsWith("%")
    ? (Number.parseFloat(token) / 100) * percentScale
    : Number.parseFloat(token);
}

function srgbCompand(linear: number): number {
  const c = Math.max(0, Math.min(1, linear));
  return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
}

function oklabToHex(L: number, a: number, b: number): string {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  return rgbToHex({
    r:
      srgbCompand(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) * 255,
    g:
      srgbCompand(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) *
      255,
    b:
      srgbCompand(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s) * 255,
  });
}

function parseOklch(value: string): string | null {
  const match = /^oklch\(([^)]+)\)$/i.exec(value);
  if (!match) {
    return null;
  }
  const [main, alpha] = match[1]!.split("/").map((s) => s.trim());
  if (alpha !== undefined && isTransparentAlpha(alpha)) {
    return null;
  }
  const parts = main!.split(/\s+/).filter(Boolean);
  if (parts.length !== 3) {
    return null;
  }
  const l = oklabComponent(parts[0]!, 1);
  const c = oklabComponent(parts[1]!, 0.4);
  const h =
    parts[2] === "none" ? 0 : Number.parseFloat(parts[2]!.replace(/deg$/i, ""));
  if (!Number.isFinite(l) || !Number.isFinite(c) || !Number.isFinite(h)) {
    return null;
  }
  const hueRad = (h * Math.PI) / 180;
  return oklabToHex(l, c * Math.cos(hueRad), c * Math.sin(hueRad));
}

function parseOklab(value: string): string | null {
  const match = /^oklab\(([^)]+)\)$/i.exec(value);
  if (!match) {
    return null;
  }
  const [main, alpha] = match[1]!.split("/").map((s) => s.trim());
  if (alpha !== undefined && isTransparentAlpha(alpha)) {
    return null;
  }
  const parts = main!.split(/\s+/).filter(Boolean);
  if (parts.length !== 3) {
    return null;
  }
  const l = oklabComponent(parts[0]!, 1);
  const a = oklabComponent(parts[1]!, 0.4);
  const b = oklabComponent(parts[2]!, 0.4);
  if (!Number.isFinite(l) || !Number.isFinite(a) || !Number.isFinite(b)) {
    return null;
  }
  return oklabToHex(l, a, b);
}

export function normalizeColor(raw: string): string | null {
  const value = raw.trim().toLowerCase();
  if (!value || NON_COLOR_KEYWORDS.has(value)) {
    return null;
  }
  if (value.startsWith("#")) {
    return parseHex(value);
  }
  if (value.startsWith("rgb") || value.startsWith("hsl")) {
    return parseFunctional(value);
  }
  if (value.startsWith("oklch")) {
    return parseOklch(value);
  }
  if (value.startsWith("oklab")) {
    return parseOklab(value);
  }
  return NAMED_COLORS[value] ?? null;
}

function toRgb(hex: string): Rgb {
  return {
    r: Number.parseInt(hex.slice(1, 3), 16),
    g: Number.parseInt(hex.slice(3, 5), 16),
    b: Number.parseInt(hex.slice(5, 7), 16),
  };
}

export function lumaFromChannels(r: number, g: number, b: number): number {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

export function luminance(hex: string): number {
  const { r, g, b } = toRgb(hex);
  return lumaFromChannels(r, g, b);
}

function wcagLuminance(hex: string): number {
  const { r, g, b } = toRgb(hex);
  const linear = [r, g, b].map((channelValue) => {
    const c = channelValue / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [wcagLuminance(a), wcagLuminance(b)].sort(
    (x, y) => y - x,
  ) as [number, number];
  return (lighter + 0.05) / (darker + 0.05);
}

export function readableTextOn(background: string): string {
  return contrastRatio("#ffffff", background) >=
    contrastRatio("#000000", background)
    ? "#ffffff"
    : "#000000";
}

function saturation(hex: string): number {
  const { r, g, b } = toRgb(hex);
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === min) {
    return 0;
  }
  const l = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * l - 1));
}

function isNeutral(hex: string): boolean {
  const l = luminance(hex);
  return saturation(hex) < 0.15 || l > 0.93 || l < 0.07;
}

export function classifyColors(
  ranked: Array<{ hex: string; prominence: number }>,
  paletteHexes: ReadonlySet<string> = new Set(),
): ProfileColor[] {
  const chromatic = ranked.filter((c) => !isNeutral(c.hex));
  const neutrals = ranked.filter((c) => isNeutral(c.hex));

  const rest = chromatic.slice(1);
  const ordered =
    chromatic.length === 0
      ? chromatic
      : [
          chromatic[0]!,
          ...rest.filter((c) => paletteHexes.has(c.hex)),
          ...rest.filter((c) => !paletteHexes.has(c.hex)),
        ];

  const lightestNeutral = neutrals.reduce<string | null>(
    (best, c) =>
      best === null || luminance(c.hex) > luminance(best) ? c.hex : best,
    null,
  );
  const darkestNeutral = neutrals.reduce<string | null>(
    (best, c) =>
      best === null || luminance(c.hex) < luminance(best) ? c.hex : best,
    null,
  );

  const chromaticRole = (index: number): ColorRole =>
    index === 0 ? "primary" : index === 1 ? "secondary" : "accent";

  const roleFor = (hex: string): ColorRole => {
    const chromaticIndex = ordered.findIndex((c) => c.hex === hex);
    if (chromaticIndex >= 0) {
      return chromaticRole(chromaticIndex);
    }
    if (hex === lightestNeutral) {
      return "background";
    }
    if (hex === darkestNeutral) {
      return "text";
    }
    return "other";
  };

  return ranked.map((c) => ({
    hex: c.hex,
    prominence: c.prominence,
    role: roleFor(c.hex),
  }));
}
