import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import CalendarView from "@/components/workspace/CalendarView";
import { getCalendarEvents, getCalendarFeedTenant } from "@/database/calendar";
import { calendarFeedUrl } from "@/lib/calendar/feed";
import { rootUrl, tenantUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  canManageMembers,
  getCurrentUser,
} from "@/middleware/auth";
import { getTenantIdBySlug } from "@/database/tenants";

export const metadata: Metadata = { title: "Kalender" };

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTH_PARAM = /^(\d{4})-(0[1-9]|1[0-2])$/;

function currentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Stockholm",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${get("year")}-${get("month")}`;
}

export default function CalendarPage(
  props: Parameters<typeof CalendarContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <CalendarContent {...props} />
    </Suspense>
  );
}

async function CalendarContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ month?: string }>;
}) {
  const { slug } = await params;
  const { month: monthParam } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) redirect(rootUrl("/workspaces"));

  const tenantId = await getTenantIdBySlug(slug);
  if (!tenantId) redirect(rootUrl("/workspaces"));

  const month =
    monthParam && MONTH_PARAM.test(monthParam) ? monthParam : currentMonth();
  const [year, monthIndex] = month.split("-").map(Number);
  const from = new Date(Date.UTC(year, monthIndex - 1, 1) - 8 * DAY_MS);
  const to = new Date(Date.UTC(year, monthIndex, 1) + 8 * DAY_MS);

  const [events, feedTenant] = await Promise.all([
    getCalendarEvents(tenantId, from, to),
    getCalendarFeedTenant(tenantId),
  ]);

  return (
    <WorkspaceShell user={user} slug={slug} width="full">
      <CalendarView
        month={month}
        thisMonth={currentMonth()}
        events={events}
        feedUrl={calendarFeedUrl(tenantId, feedTenant?.calendarFeedVersion ?? 0)}
        feedName={`${feedTenant?.name ?? slug} · Flöda`}
        editorBaseUrl={tenantUrl(slug, "/editor/")}
        canManage={canManageMembers(user, tenantId)}
      />
    </WorkspaceShell>
  );
}
