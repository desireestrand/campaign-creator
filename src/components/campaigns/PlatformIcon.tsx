import type { Platform } from "@prisma/client";
import {
  AtSign,
  Camera,
  Infinity as InfinityIcon,
  type LucideIcon,
  Mail,
  MessageSquare,
  MousePointerClick,
  Music2,
  Play,
} from "lucide-react";

interface PlatformBrand {
  mark: LucideIcon | string;
  tile: string;
  ink?: string;
}

export const PLATFORM_BRAND: Record<Platform, PlatformBrand> = {
  INSTAGRAM: {
    mark: Camera,
    tile: "bg-linear-to-br from-amber-400 via-pink-500 to-purple-600",
  },
  FACEBOOK: {
    mark: "f",
    tile: "bg-[#1877F2]",
  },
  THREADS: {
    mark: AtSign,
    tile: "bg-black",
  },
  LINKEDIN: {
    mark: "in",
    tile: "bg-[#0A66C2]",
  },
  TIKTOK: {
    mark: Music2,
    tile: "bg-black",
  },
  YOUTUBE: {
    mark: Play,
    tile: "bg-[#FF0000]",
  },
  GOOGLE_ADS: {
    mark: MousePointerClick,
    tile: "bg-[#FBBC04]",
    ink: "text-gray-900",
  },
  META_ADS: {
    mark: InfinityIcon,
    tile: "bg-[#0866FF]",
  },
  EMAIL: {
    mark: Mail,
    tile: "bg-violet-600",
  },
  SMS: {
    mark: MessageSquare,
    tile: "bg-emerald-600",
  },
};

const SIZES = {
  sm: { box: "h-5 w-5 rounded text-[10px]", glyph: "h-3 w-3" },
  md: { box: "h-7 w-7 rounded-md text-xs", glyph: "h-3.5 w-3.5" },
  lg: { box: "h-9 w-9 rounded-lg text-sm", glyph: "h-4.5 w-4.5" },
} as const;

export default function PlatformIcon({
  platform,
  size = "md",
}: {
  platform: Platform;
  size?: keyof typeof SIZES;
}) {
  const { mark: Mark, tile, ink = "text-white" } = PLATFORM_BRAND[platform];
  const { box, glyph } = SIZES[size];
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center font-bold leading-none tracking-tight ${ink} ${box} ${tile}`}
    >
      {typeof Mark === "string" ? Mark : <Mark className={glyph} />}
    </span>
  );
}
