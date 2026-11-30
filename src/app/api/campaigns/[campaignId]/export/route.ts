import type { NextRequest } from "next/server";
import type { Platform } from "@prisma/client";
import { requireTenantUser } from "@/middleware/auth";
import { getCampaignForExport } from "@/database/campaigns";
import { readImage } from "@/lib/storage";
import { createZip } from "@/lib/zip";
import { buildEmailHtml } from "@/lib/emailHtml";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/campaignOptions";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

type ExportCampaign = NonNullable<
  Awaited<ReturnType<typeof getCampaignForExport>>
>;
type ExportPost = ExportCampaign["posts"][number];
type ZipEntry = { name: string; data: string | Buffer };

const slug = (s: string | null | undefined) =>
  (s ?? "")
    .toLowerCase()
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "kampanj";

const csvCell = (v: unknown) => {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function fullText(post: ExportPost) {
  switch (post.platform) {
    case "EMAIL":
      return post.bodyText;
    case "SMS":
      return [post.bodyText, post.link].filter(Boolean).join(" ");
    case "GOOGLE_ADS":
    case "META_ADS":
      return post.bodyText;
    default:
      return [post.headline, post.bodyText, post.hashtags]
        .filter(Boolean)
        .join("\n\n");
  }
}

async function loadImage(url: string | null) {
  const file = await readImage(url);
  return file && file.contentType in EXT
    ? { data: file.data, contentType: file.contentType as keyof typeof EXT }
    : null;
}

const EXT = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ campaignId: string }> },
) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;

    const campaign = await getCampaignForExport(tenantId, campaignId);
    if (!campaign) throw notFound("Kampanjen hittades inte");

    const base = slug(campaign.title);
    const files: ZipEntry[] = [];
    const imageFor: Partial<Record<Platform, string>> = {};

    const posts = (PLATFORMS as Platform[])
      .map((p) => campaign.posts.find((post) => post.platform === p))
      .filter((post): post is ExportPost => !!post);

    const imagePosts = posts.filter((p) => p.platform !== "SMS");
    for (const slot of ["A", "B"] as const) {
      const url = slot === "A" ? campaign.imageUrl : campaign.imageUrlB;
      const pick = (p: ExportPost) =>
        p.imageVariant === "B" && campaign.imageUrlB ? "B" : "A";
      const users = imagePosts.filter((p) => pick(p) === slot);
      if (!url || !users.length) continue;
      const image = await loadImage(url);
      if (!image) continue;
      const name = `bilder/${base}-bild-${slot.toLowerCase()}.${EXT[image.contentType]}`;
      files.push({ name, data: image.data });
      for (const post of users) imageFor[post.platform] = name;
    }

    const link = (post: ExportPost) =>
      post.link || campaign.ctaLink || campaign.tenant.website || "";

    const header = [
      "Plattform",
      "Text",
      "Rubrik",
      "Förhandstext",
      "Beskrivning",
      "Brödtext",
      "Hashtaggar",
      "CTA",
      "Länk",
      "Bild",
    ];
    const rows = posts.map((post) => [
      PLATFORM_LABELS[post.platform],
      fullText(post),
      post.headline,
      post.preheader,
      post.description,
      post.bodyText,
      post.hashtags,
      post.cta,
      link(post),
      imageFor[post.platform] ?? "",
    ]);

    const csv =
      "﻿" +
      [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") +
      "\r\n";

    const txt = posts
      .map((post) => {
        const lines = [`=== ${PLATFORM_LABELS[post.platform]} ===`];
        const add = (label: string, v: string | null | undefined) =>
          v && lines.push(`${label}: ${v}`);
        add(post.platform === "EMAIL" ? "Ämnesrad" : "Rubrik", post.headline);
        add("Förhandstext", post.preheader);
        add("Beskrivning", post.description);
        lines.push("", post.bodyText, "");
        add("Hashtaggar", post.hashtags);
        add("CTA", post.cta);
        add("Länk", link(post));
        add("Bild", imageFor[post.platform]);
        return lines.join("\n");
      })
      .join("\n\n");

    files.unshift(
      { name: `${base}-inlagg.csv`, data: csv },
      { name: `${base}-inlagg.txt`, data: `${txt}\n` },
    );

    const email = posts.find((post) => post.platform === "EMAIL");
    if (email) {
      files.splice(2, 0, {
        name: `${base}-epost.html`,
        data: buildEmailHtml({
          subject: email.headline,
          preheader: email.preheader,
          bodyText: email.bodyText,
          cta: email.cta,
          ctaUrl: link(email) || null,
          brandName: campaign.tenant.name,
          brandColors: campaign.tenant.brandColors,
          imageSrc: imageFor.EMAIL ?? null,
          website: campaign.tenant.website,
        }),
      });
    }

    const zip = createZip(files);
    return new Response(new Uint8Array(zip), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${base}-exportpaket.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleRouteError(
      req,
      error,
      "Det gick inte att exportera kampanjen",
    );
  }
}
