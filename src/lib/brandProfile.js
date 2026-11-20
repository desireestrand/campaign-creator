const slugHandle = (name) =>
  (name ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9åäö]+/g, "")
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o") || "foretag";

export function handleFor(profile, platform, name) {
  return profile?.handles?.[platform] || slugHandle(name);
}

export function domainFor(profile, name) {
  if (profile?.website) {
    try {
      return new URL(profile.website).hostname.replace(/^www\./, "");
    } catch {}
  }
  return `${slugHandle(name)}.se`;
}

export function emailFor(profile, name) {
  return profile?.senderEmail || `info@${domainFor(profile, name)}`;
}

export function withBrandColors(prompt, brandColors) {
  if (!brandColors?.length) return prompt;
  return `${prompt}. Use the brand colour palette ${brandColors.join(", ")} prominently.`;
}

export const DEFAULT_AVATAR_COLOR = "#111827";

export function avatarColor(profile) {
  return profile?.brandColors?.[0] ?? DEFAULT_AVATAR_COLOR;
}

export function textOn(hex) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160 ? "#111827" : "#FFFFFF";
}
