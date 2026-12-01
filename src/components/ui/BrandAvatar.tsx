"use client";

import { useEffect, useState } from "react";
import { avatarColor, textOn, type BrandProfileLike } from "@/lib/brandProfile";

interface LogoLook {
  transparent: boolean;
  light: boolean;
}

const SAMPLE = 32;
const looks = new Map<string, LogoLook | null>();

function analyzeLogo(url: string): Promise<LogoLook | null> {
  if (looks.has(url)) return Promise.resolve(looks.get(url) ?? null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const done = (look: LogoLook | null) => {
      looks.set(url, look);
      resolve(look);
    };
    img.onerror = () => done(null);
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = SAMPLE;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return done(null);
        ctx.drawImage(img, 0, 0, SAMPLE, SAMPLE);
        const data = ctx.getImageData(0, 0, SAMPLE, SAMPLE).data;
        let clear = 0;
        let weight = 0;
        let luma = 0;
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3] / 255;
          if (a < 0.5) clear++;
          weight += a;
          luma +=
            a * (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        }
        const transparent = clear / (SAMPLE * SAMPLE) > 0.05;
        done({ transparent, light: weight > 0 && luma / weight > 200 });
      } catch {
        done(null);
      }
    };
    img.src = url;
  });
}

function backgroundFor(look: LogoLook | null, profile: BrandProfileLike) {
  if (!look?.transparent || !look.light) return "#FFFFFF";
  const brand = avatarColor(profile);
  return textOn(brand) === "#FFFFFF" ? brand : "#1F2937";
}

export default function BrandAvatar({
  name,
  profile,
  className = "h-8 w-8 text-sm",
  shape = "rounded-full",
}: {
  name: string;
  profile?: BrandProfileLike | null;
  className?: string;
  shape?: string;
}) {
  const url = profile?.avatarUrl ?? null;
  const [analyzed, setAnalyzed] = useState<{
    url: string;
    look: LogoLook | null;
  }>();
  const look =
    url && analyzed?.url === url
      ? analyzed.look
      : (url && looks.get(url)) || null;

  useEffect(() => {
    if (!url) return;
    let active = true;
    analyzeLogo(url).then((result) => {
      if (active) setAnalyzed({ url, look: result });
    });
    return () => {
      active = false;
    };
  }, [url]);

  if (url && profile) {
    return (
      <span
        aria-hidden
        style={{ backgroundColor: backgroundFor(look, profile) }}
        className={`flex shrink-0 overflow-hidden border border-gray-200 ${shape} ${className}`}
      >
        <img
          src={url}
          alt=""
          className={`h-full w-full object-contain ${
            look?.transparent ? "scale-75" : ""
          }`}
        />
      </span>
    );
  }
  const bg = avatarColor(profile);
  return (
    <span
      aria-hidden
      style={{ backgroundColor: bg, color: textOn(bg) }}
      className={`flex shrink-0 items-center justify-center font-bold uppercase ${shape} ${className}`}
    >
      {name?.trim()[0] ?? "?"}
    </span>
  );
}
