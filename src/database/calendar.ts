import "server-only";
import type { PublicationStatus } from "@prisma/client";
import { prisma } from "./prisma";
import type { CalendarEvent, CalendarStatus } from "@/lib/calendar/events";

const publicationSelect = {
  id: true,
  platform: true,
  status: true,
  accountName: true,
  permalink: true,
  adTestId: true,
  scheduledFor: true,
  endsAt: true,
  createdAt: true,
  campaign: { select: { id: true, title: true } },
} as const;

export async function getCalendarEvents(
  tenantId: string,
  from: Date,
  to: Date,
  now = new Date(),
): Promise<CalendarEvent[]> {
  const rows = await prisma.publication.findMany({
    where: {
      campaign: { tenantId },
      status: { not: "FAILED" },
      OR: [
        { createdAt: { gte: from, lt: to } },
        { scheduledFor: { gte: from, lt: to } },
        {
          endsAt: { gte: from },
          OR: [
            { scheduledFor: { lt: to } },
            { scheduledFor: null, createdAt: { lt: to } },
          ],
        },
      ],
    },
    orderBy: { createdAt: "asc" },
    select: publicationSelect,
  });

  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.platform === "META_ADS" ? (row.adTestId ?? row.id) : row.id;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }

  return [...groups.entries()].map(([id, group]) => {
    const first = group[0];
    const start = new Date(
      Math.min(...group.map((r) => (r.scheduledFor ?? r.createdAt).getTime())),
    );
    const ends = group.map((r) => r.endsAt?.getTime() ?? null);
    const end = ends.every((t) => t !== null)
      ? new Date(Math.max(...(ends as number[])))
      : null;
    const isAd = first.platform === "META_ADS";

    return {
      id,
      kind: isAd ? "ad" : "post",
      platform: first.platform,
      campaignId: first.campaign.id,
      campaignTitle: first.campaign.title,
      start: start.toISOString(),
      end: isAd && end ? end.toISOString() : null,
      status: isAd
        ? adStatus(group.map((r) => r.status), start, end, now)
        : first.status === "UNPUBLISHED"
          ? "removed"
          : "published",
      accountName: first.accountName,
      permalink: first.permalink,
      adCount: isAd ? group.length : 0,
    };
  });
}

function adStatus(
  statuses: PublicationStatus[],
  start: Date,
  end: Date | null,
  now: Date,
): CalendarStatus {
  const active = statuses.filter((s) => s !== "UNPUBLISHED");
  if (active.length === 0) return "removed";
  if (end && end <= now) return "ended";
  if (active.every((s) => s === "PAUSED")) return "paused";
  return start > now ? "scheduled" : "live";
}

export async function getCalendarFeedTenant(tenantId: string) {
  return prisma.tenant.findUnique({
    where: { id: tenantId },
    select: { id: true, name: true, slug: true, calendarFeedVersion: true },
  });
}

export async function rotateCalendarFeed(tenantId: string) {
  const { calendarFeedVersion } = await prisma.tenant.update({
    where: { id: tenantId },
    data: { calendarFeedVersion: { increment: 1 } },
    select: { calendarFeedVersion: true },
  });
  return calendarFeedVersion;
}
