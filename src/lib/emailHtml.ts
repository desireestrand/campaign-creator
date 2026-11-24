import { avatarColor, textOn } from "./brandProfile";

export interface EmailHtmlInput {
  subject: string | null;
  preheader: string | null;
  bodyText: string;
  cta: string | null;
  ctaUrl: string | null;
  brandName: string;
  brandColors?: string[];
  imageSrc?: string | null;
  logoSrc?: string | null;
  website?: string | null;
}

const FONT = "Arial, Helvetica, sans-serif";

const escapeHtml = (s: string) =>
  s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

function paragraphs(text: string) {
  return text
    .trim()
    .split(/\n\s*\n/)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:24px;color:#202124;">${escapeHtml(p.trim()).replace(/\n/g, "<br>")}</p>`,
    )
    .join("\n");
}

export function buildEmailHtml(input: EmailHtmlInput): string {
  const subject = escapeHtml(input.subject || "");
  const brandName = escapeHtml(input.brandName);
  const brand = avatarColor({ brandColors: input.brandColors });
  const onBrand = textOn(brand);

  const preheader = input.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#ffffff;opacity:0;">${escapeHtml(input.preheader)}${"&#847;&zwnj;&nbsp;".repeat(30)}</div>`
    : "";

  const header = input.logoSrc
    ? `<img src="${escapeHtml(input.logoSrc)}" alt="${brandName}" height="40" style="display:block;height:40px;width:auto;border:0;">`
    : `<span style="font-family:${FONT};font-size:20px;font-weight:bold;color:#202124;">${brandName}</span>`;

  const image = input.imageSrc
    ? `<tr><td style="padding:0;"><img src="${escapeHtml(input.imageSrc)}" alt="" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;"></td></tr>`
    : "";

  const button =
    input.cta && input.ctaUrl
      ? `<tr><td style="padding:0 32px 32px;">
  <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
    <td style="border-radius:6px;background-color:${brand};">
      <a href="${escapeHtml(input.ctaUrl)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:bold;color:${onBrand};text-decoration:none;border-radius:6px;">${escapeHtml(input.cta)}</a>
    </td>
  </tr></table>
</td></tr>`
      : "";

  const website = input.website
    ? ` · <a href="${escapeHtml(input.website)}" style="color:#5f6368;">${escapeHtml(input.website.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a>`
    : "";

  return `<!DOCTYPE html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background-color:#f3f4f6;">
${preheader}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f3f4f6;">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background-color:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="padding:24px 32px;border-bottom:4px solid ${brand};">${header}</td></tr>
${image}
<tr><td style="padding:32px 32px 16px;">
${paragraphs(input.bodyText)}
</td></tr>
${button}
</table>
<p style="margin:16px 0 0;font-family:${FONT};font-size:12px;line-height:18px;color:#5f6368;">${brandName}${website}</p>
</td></tr>
</table>
</body>
</html>
`;
}

export function emailHtmlFilename(title: string) {
  const base =
    title
      .toLowerCase()
      .replace(/[åä]/g, "a")
      .replace(/ö/g, "o")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "kampanj";
  return `${base}-epost.html`;
}
