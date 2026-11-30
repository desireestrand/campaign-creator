import type { LogoTone } from "./types";

export const LIGHT_THRESHOLD = 0.75;

const INK_ALPHA = 128;

const OPAQUE_COVERAGE = 0.95;

export type ToneStats = {
  pixels: number;
  covered: number;
  lumaSum: number;
};

export function emptyToneStats(): ToneStats {
  return { pixels: 0, covered: 0, lumaSum: 0 };
}

export function accumulateRgba(
  rgba: ArrayLike<number>,
  stats: ToneStats,
): void {
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    stats.pixels++;
    if (rgba[i + 3]! < INK_ALPHA) {
      continue;
    }
    stats.covered++;
    stats.lumaSum +=
      (0.2126 * rgba[i]! + 0.7152 * rgba[i + 1]! + 0.0722 * rgba[i + 2]!) / 255;
  }
}

export function toneFromStats(stats: ToneStats): LogoTone {
  if (stats.pixels === 0 || stats.covered === 0) {
    return "unknown";
  }
  if (stats.covered / stats.pixels >= OPAQUE_COVERAGE) {
    return "dark";
  }
  return stats.lumaSum / stats.covered >= LIGHT_THRESHOLD ? "light" : "dark";
}
