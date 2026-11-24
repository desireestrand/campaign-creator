/** Brand fields the preview helpers read; all optional. */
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

export function domainFor(profile: Profile, name: string) {
  if (profile?.website) {
    try {
      return new URL(profile.website).hostname.replace(/^www\./, "");
    } catch {}
  }
  return `${slugHandle(name)}.se`;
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

/** Dark or white text, whichever reads best on the given hex background. */
export function textOn(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#111827" : "#FFFFFF";
}
