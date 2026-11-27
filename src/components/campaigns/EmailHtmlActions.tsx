"use client";

import { Code } from "lucide-react";
import CopyButton from "@/components/ui/CopyButton";
import { buildEmailHtml, type EmailHtmlInput } from "@/lib/emailHtml";

function absolute(url: string | null | undefined) {
  if (!url) return null;
  return new URL(url, window.location.origin).href;
}

export default function EmailHtmlActions({ email }: { email: EmailHtmlInput }) {
  const html = () =>
    buildEmailHtml({
      ...email,
      imageSrc: absolute(email.imageSrc),
      logoSrc: absolute(email.logoSrc),
    });

  return <CopyButton text={html} label="Kopiera HTML" icon={Code} />;
}
