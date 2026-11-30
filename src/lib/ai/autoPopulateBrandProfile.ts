import "server-only";

import { prisma } from "@/database/prisma";
import { extractFromWebsite } from "@/lib/graphicalProfile/website/extract";
import { synthesizeBrandProfile } from "@/lib/ai/brandAi";
import { resolveAiConfig } from "@/lib/ai/config";
import { downloadLogo } from "@/lib/logoImport";
import { PLATFORMS } from "@/lib/campaignOptions";
import { noreplyEmailFor } from "@/lib/brandProfile";
import {
  MAX_BRAND_COLORS,
  platformsForFoundHandles,
} from "@/validators/profileValidator";

async function persistTopLogo(
  tenantId: string,
  logos: Array<{ url: string; kind: string }>,
  signal: AbortSignal,
): Promise<string | null> {
  const ordered = [
    ...logos.filter((l) => l.kind !== "og-image"),
    ...logos.filter((l) => l.kind === "og-image"),
  ];

  for (const logo of ordered.slice(0, 3)) {
    try {
      const stored = await downloadLogo(tenantId, logo.url, signal);
      if (stored) return stored;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export async function autoPopulateBrandProfile(params: {
  tenantId: string;
  brandName: string;
  website: string;
}): Promise<void> {
  const targetUrl = params.website;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);

  try {
    const [webExtraction, aiConfig] = await Promise.all([
      extractFromWebsite(targetUrl, { signal: controller.signal }).catch(
        () => null,
      ),
      resolveAiConfig(params.tenantId),
    ]);

    const brandColors = webExtraction
      ? [
          ...new Set(
            webExtraction.colors
              .filter(
                (c) =>
                  c.role === "primary" ||
                  c.role === "secondary" ||
                  c.role === "accent",
              )
              .concat(webExtraction.colors)
              .map((c) => c.hex.toUpperCase()),
          ),
        ].slice(0, MAX_BRAND_COLORS)
      : [];

    const [aiProfile, avatarUrl] = await Promise.all([
      synthesizeBrandProfile(
        {
          brandName: params.brandName,
          websiteUrl: webExtraction?.sourceRef ?? targetUrl,
          pageText: webExtraction?.textContext ?? null,
        },
        aiConfig,
      ).catch(() => null),
      webExtraction?.logos.length
        ? persistTopLogo(
            params.tenantId,
            webExtraction.logos,
            controller.signal,
          )
        : Promise.resolve(null),
    ]);

    const cleanWebsite = (webExtraction?.sourceRef ?? targetUrl)
      .replace(/^https?:\/\//i, "")
      .replace(/\/$/, "");

    await prisma.tenant.update({
      where: { id: params.tenantId },
      data: {
        website: cleanWebsite || undefined,
        senderEmail:
          aiProfile?.senderEmail || noreplyEmailFor(cleanWebsite) || undefined,
        ...(avatarUrl ? { avatarUrl } : {}),
        ...(brandColors.length > 0 ? { brandColors } : {}),
        ...(aiProfile
          ? {
              brandDescription: aiProfile.brandDescription || undefined,
              targetAudience: aiProfile.targetAudience || undefined,
              toneOfVoice: aiProfile.toneOfVoice || undefined,
              forbiddenWords: aiProfile.forbiddenWords,
              preferredCtaStyle: aiProfile.preferredCtaStyle || undefined,
              handles: aiProfile.handles,
              platforms: platformsForFoundHandles(PLATFORMS, aiProfile.handles),
            }
          : {}),
      },
    });
  } catch (err) {
    console.warn("[autoPopulateBrandProfile] Skipped:", err);
  } finally {
    clearTimeout(timeout);
  }
}
