"use client";

import { useState } from "react";
import { AlertTriangle, Check, Code, Download } from "lucide-react";
import {
  buildEmailHtml,
  emailHtmlFilename,
  type EmailHtmlInput,
} from "@/lib/emailHtml";
import { buttonSecondary, buttonSm, hintClass } from "@/utils/styles";

interface Props {
  campaignTitle: string;
  email: EmailHtmlInput;
}

function absolute(url: string | null | undefined) {
  if (!url) return null;
  return new URL(url, window.location.origin).href;
}

export default function EmailHtmlActions({ campaignTitle, email }: Props) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">(
    "idle",
  );

  const html = () =>
    buildEmailHtml({
      ...email,
      imageSrc: absolute(email.imageSrc),
      logoSrc: absolute(email.logoSrc),
    });

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(html());
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
    setTimeout(() => setCopyState("idle"), 2000);
  }

  function handleDownload() {
    const url = URL.createObjectURL(
      new Blob([html()], { type: "text/html;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = emailHtmlFilename(campaignTitle);
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-2 border-t border-gray-100 pt-5">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className={`${buttonSecondary} ${buttonSm}`}
        >
          {copyState === "copied" ? (
            <Check className="h-3.5 w-3.5 text-green-600" />
          ) : copyState === "error" ? (
            <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
          ) : (
            <Code className="h-3.5 w-3.5" />
          )}
          <span aria-live="polite">
            {copyState === "copied"
              ? "HTML kopierad!"
              : copyState === "error"
                ? "Kopieringen misslyckades"
                : "Kopiera HTML"}
          </span>
        </button>
        <button
          type="button"
          onClick={handleDownload}
          className={`${buttonSecondary} ${buttonSm}`}
        >
          <Download className="h-3.5 w-3.5" />
          Ladda ner HTML
        </button>
      </div>
      <p className={hintClass}>
        Klistra in i ditt e-postverktygs HTML-läge. Bilder länkas från Flöda och
        måste vara publikt nåbara för att visas hos mottagaren.
      </p>
    </div>
  );
}
