import { requireTenantUser } from "@/middleware/auth";
import { getCampaignForExport } from "@/database/campaigns";
import { readUpload } from "@/lib/storage";
import { createZip } from "@/lib/zip";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/campaignOptions";
import { notFound } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

const UPLOAD_PREFIX = "/uploads/";

const slug = (s) =>
  (s ?? "")
    .toLowerCase()
    .replace(/[åä]/g, "a")
    .replace(/ö/g, "o")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "kampanj";

const csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

function fullText(post) {
  switch (post.platform) {
    case "EMAIL":
      return post.bodyText;
    case "SMS":
      return [post.bodyText, post.link].filter(Boolean).join(" ");
    case "GOOGLE_ADS":
      return post.bodyText;
    default:
      return [post.headline, post.bodyText, post.hashtags]
        .filter(Boolean)
        .join("\n\n");
  }
}

async function loadImage(url) {
  if (!url?.startsWith(UPLOAD_PREFIX)) return null;
  return readUpload(url.slice(UPLOAD_PREFIX.length).split("/"));
}

const EXT = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function GET(req, { params }) {
  try {
    const { tenantId } = await requireTenantUser();
    const { campaignId } = await params;

    const campaign = await getCampaignForExport(tenantId, campaignId);
    if (!campaign) throw notFound("Kampanjen hittades inte");

    const base = slug(campaign.orgName);
    const files = [];
    const imageFor = {};

    const main = await loadImage(campaign.imageUrl);
    if (main) {
      const name = `bilder/${base}-kampanjbild.${EXT[main.contentType]}`;
      files.push({ name, data: main.data });
    }

    const posts = PLATFORMS.map((p) =>
      campaign.posts.find((post) => post.platform === p),
    ).filter(Boolean);

    for (const post of posts) {
      if (post.platform === "SMS" || post.platform === "GOOGLE_ADS") continue;
      const edited = await loadImage(post.editedImageUrl);
      if (edited) {
        const name = `bilder/${base}-${slug(PLATFORM_LABELS[post.platform])}.${EXT[edited.contentType]}`;
        files.push({ name, data: edited.data });
        imageFor[post.platform] = name;
      } else if (main) {
        imageFor[post.platform] = files[0].name;
      }
    }

    const link = (post) => post.link || campaign.tenant.website || "";

    const header = [
      "Plattform",
      "Text",
      "Rubrik",
      "Förhandstext",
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
        const add = (label, v) => v && lines.push(`${label}: ${v}`);
        add(post.platform === "EMAIL" ? "Ämnesrad" : "Rubrik", post.headline);
        add("Förhandstext", post.preheader);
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
      { name: `${base}-inlagg.txt`, data: `﻿${txt}\n` },
    );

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
