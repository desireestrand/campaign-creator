import type { Platform } from "@prisma/client";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";

export type CalendarStatus =
  | "scheduled"
  | "live"
  | "paused"
  | "ended"
  | "published"
  | "removed";

export interface CalendarEvent {
  id: string;
  kind: "post" | "ad";
  platform: Platform;
  campaignId: string;
  campaignTitle: string;
  start: string;
  end: string | null;
  status: CalendarStatus;
  accountName: string;
  permalink: string | null;
  adCount: number;
}

export const STATUS_LABELS: Record<CalendarStatus, string> = {
  scheduled: "Schemalagd",
  live: "Pågår",
  paused: "Pausad",
  ended: "Avslutad",
  published: "Publicerad",
  removed: "Avpublicerad",
};

const POINT_EVENT_MS = 30 * 60 * 1000;

export function eventTitle(e: CalendarEvent) {
  return `${PLATFORM_LABELS[e.platform]}: ${e.campaignTitle}`;
}

export function eventRange(e: CalendarEvent) {
  const start = new Date(e.start);
  const end = e.end ? new Date(e.end) : new Date(start.getTime() + POINT_EVENT_MS);
  return { start, end };
}

export function eventDetails(e: CalendarEvent, editorUrl: string) {
  return [
    STATUS_LABELS[e.status],
    e.kind === "ad"
      ? `${e.adCount} ${e.adCount === 1 ? "annons" : "annonser"} · ${e.accountName}`
      : e.accountName,
    e.kind === "ad" && !e.end ? "Löper tills vidare" : null,
    e.permalink,
    editorUrl,
  ]
    .filter(Boolean)
    .join("\n");
}
