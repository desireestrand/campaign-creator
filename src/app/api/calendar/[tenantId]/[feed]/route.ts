import type { NextRequest } from "next/server";
import { getCalendarEvents, getCalendarFeedTenant } from "@/database/calendar";
import { buildIcs } from "@/lib/calendar/ics";
import { isValidFeedSignature } from "@/lib/calendar/feed";
import { tenantUrl } from "@/lib/domain";

const DAY_MS = 24 * 60 * 60 * 1000;

type Context = { params: Promise<{ tenantId: string; feed: string }> };

export async function GET(_req: NextRequest, { params }: Context) {
  const { tenantId, feed } = await params;
  const signature = feed.endsWith(".ics") ? feed.slice(0, -4) : "";
  const tenant = signature ? await getCalendarFeedTenant(tenantId) : null;

  if (
    !tenant ||
    !isValidFeedSignature(tenant.id, tenant.calendarFeedVersion, signature)
  ) {
    return new Response("Not found", { status: 404 });
  }

  const now = new Date();
  const events = await getCalendarEvents(
    tenant.id,
    new Date(now.getTime() - 365 * DAY_MS),
    new Date(now.getTime() + 2 * 365 * DAY_MS),
    now,
  );

  const body = buildIcs(events, {
    name: `${tenant.name} · Flöda`,
    editorUrl: (e) => tenantUrl(tenant.slug, `/editor/${e.campaignId}`),
    now,
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="floda.ics"',
      "Cache-Control": "private, max-age=900",
    },
  });
}
