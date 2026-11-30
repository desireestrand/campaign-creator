import "server-only";

import { Buffer } from "node:buffer";
import { inflateSync } from "node:zlib";

import { accumulateRgba, emptyToneStats, toneFromStats } from "../tone";
import type { LogoTone } from "../types";

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const CHANNELS: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

const MAX_PIXELS = 4_000_000;

type Chunks = {
  ihdr: Uint8Array | null;
  plte: Uint8Array | null;
  trns: Uint8Array | null;
  idat: Uint8Array[];
};

function readChunks(bytes: Uint8Array): Chunks {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const chunks: Chunks = { ihdr: null, plte: null, trns: null, idat: [] };

  let offset = SIGNATURE.length;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    const start = offset + 8;
    const end = start + length;
    if (end > bytes.length) {
      break;
    }
    if (type === "IHDR") {
      chunks.ihdr = bytes.subarray(start, end);
    } else if (type === "PLTE") {
      chunks.plte = bytes.subarray(start, end);
    } else if (type === "tRNS") {
      chunks.trns = bytes.subarray(start, end);
    } else if (type === "IDAT") {
      chunks.idat.push(bytes.subarray(start, end));
    } else if (type === "IEND") {
      break;
    }
    offset = end + 4;
  }
  return chunks;
}

function paeth(left: number, up: number, upLeft: number): number {
  const p = left + up - upLeft;
  const dLeft = Math.abs(p - left);
  const dUp = Math.abs(p - up);
  const dUpLeft = Math.abs(p - upLeft);
  if (dLeft <= dUp && dLeft <= dUpLeft) {
    return left;
  }
  return dUp <= dUpLeft ? up : upLeft;
}

function unfilter(
  type: number,
  row: Uint8Array,
  prev: Uint8Array,
  bpp: number,
): boolean {
  switch (type) {
    case 0:
      return true;
    case 1:
      for (let i = bpp; i < row.length; i++) {
        row[i] = (row[i]! + row[i - bpp]!) & 0xff;
      }
      return true;
    case 2:
      for (let i = 0; i < row.length; i++) {
        row[i] = (row[i]! + prev[i]!) & 0xff;
      }
      return true;
    case 3:
      for (let i = 0; i < row.length; i++) {
        const left = i >= bpp ? row[i - bpp]! : 0;
        row[i] = (row[i]! + ((left + prev[i]!) >> 1)) & 0xff;
      }
      return true;
    case 4:
      for (let i = 0; i < row.length; i++) {
        const left = i >= bpp ? row[i - bpp]! : 0;
        const upLeft = i >= bpp ? prev[i - bpp]! : 0;
        row[i] = (row[i]! + paeth(left, prev[i]!, upLeft)) & 0xff;
      }
      return true;
    default:
      return false;
  }
}

function toRgba(
  row: Uint8Array,
  colorType: number,
  palette: Uint8Array | null,
  paletteAlpha: Uint8Array | null,
  width: number,
  out: Uint8Array,
): void {
  for (let x = 0; x < width; x++) {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 255;
    if (colorType === 0) {
      r = g = b = row[x]!;
    } else if (colorType === 4) {
      r = g = b = row[x * 2]!;
      a = row[x * 2 + 1]!;
    } else if (colorType === 2) {
      r = row[x * 3]!;
      g = row[x * 3 + 1]!;
      b = row[x * 3 + 2]!;
    } else if (colorType === 6) {
      r = row[x * 4]!;
      g = row[x * 4 + 1]!;
      b = row[x * 4 + 2]!;
      a = row[x * 4 + 3]!;
    } else {
      const index = row[x]!;
      r = palette?.[index * 3] ?? 0;
      g = palette?.[index * 3 + 1] ?? 0;
      b = palette?.[index * 3 + 2] ?? 0;
      a = paletteAlpha?.[index] ?? 255;
    }
    out[x * 4] = r;
    out[x * 4 + 1] = g;
    out[x * 4 + 2] = b;
    out[x * 4 + 3] = a;
  }
}

export function pngTone(bytes: Uint8Array): LogoTone {
  if (bytes.length < 8 || SIGNATURE.some((byte, i) => bytes[i] !== byte)) {
    return "unknown";
  }

  const { ihdr, plte, trns, idat } = readChunks(bytes);
  if (!ihdr || ihdr.length < 13 || idat.length === 0) {
    return "unknown";
  }

  const header = new DataView(ihdr.buffer, ihdr.byteOffset, ihdr.byteLength);
  const width = header.getUint32(0);
  const height = header.getUint32(4);
  const bitDepth = ihdr[8]!;
  const colorType = ihdr[9]!;
  const interlace = ihdr[12]!;
  const channels = CHANNELS[colorType];

  if (bitDepth !== 8 || interlace !== 0 || !channels) {
    return "unknown";
  }
  if (width === 0 || height === 0 || width * height > MAX_PIXELS) {
    return "unknown";
  }
  if (colorType === 3 && !plte) {
    return "unknown";
  }

  let raw: Buffer;
  try {
    raw = inflateSync(Buffer.concat(idat));
  } catch {
    return "unknown";
  }

  const stride = width * channels;
  if (raw.length < (stride + 1) * height) {
    return "unknown";
  }

  const stats = emptyToneStats();
  const rgba = new Uint8Array(width * 4);
  let prev = new Uint8Array(stride);
  let row = new Uint8Array(stride);

  for (let y = 0; y < height; y++) {
    const at = y * (stride + 1);
    row.set(raw.subarray(at + 1, at + 1 + stride));
    if (!unfilter(raw[at]!, row, prev, channels)) {
      return "unknown";
    }
    toRgba(row, colorType, plte, trns, width, rgba);
    accumulateRgba(rgba, stats);
    const done = prev;
    prev = row;
    row = done;
  }

  return toneFromStats(stats);
}
