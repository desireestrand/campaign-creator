export interface BrandProfileLike {
  avatarUrl?: string | null;
  website?: string | null;
  senderEmail?: string | null;
  handles?: Partial<Record<string, string | null>> | null;
  brandColors?: string[] | null;
}

type Profile = BrandProfileLike | null | undefined;

const slugHandle = (name: string | null | undefined) =>
  (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9åäö]+/g, "")
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o") || "foretag";

export function handleFor(profile: Profile, platform: string, name: string) {
  return profile?.handles?.[platform] || slugHandle(name);
}

export function hostnameOf(website: string | null | undefined): string | null {
  const raw = website?.trim();
  if (!raw) return null;
  try {
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    return new URL(url).hostname.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

export function noreplyEmailFor(website: string | null | undefined): string {
  const host = hostnameOf(website);
  return host ? `noreply@${host}` : "";
}

export function domainFor(profile: Profile, name: string) {
  return hostnameOf(profile?.website) ?? `${slugHandle(name)}.se`;
}

export function emailFor(profile: Profile, name: string) {
  return profile?.senderEmail || `info@${domainFor(profile, name)}`;
}

export function withBrandColors(
  prompt: string,
  brandColors: string[] | null | undefined,
) {
  if (!brandColors?.length) return prompt;
  return `${prompt}. Use the brand colour palette ${brandColors.join(", ")} prominently.`;
}

export const DEFAULT_AVATAR_COLOR = "#111827";

export function avatarColor(profile: Profile) {
  return profile?.brandColors?.[0] ?? DEFAULT_AVATAR_COLOR;
}

export function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#111827" : "#FFFFFF";
}
