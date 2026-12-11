import { NextResponse, type NextRequest } from "next/server";
import { canManageMembers, requireTenantUser } from "@/middleware/auth";
import { rotateCalendarFeed } from "@/database/calendar";
import { calendarFeedUrl } from "@/lib/calendar/feed";
import { forbidden } from "@/utils/error";
import { handleRouteError } from "@/utils/handleRouteError";

export async function POST(req: NextRequest) {
  try {
    const { user, tenantId } = await requireTenantUser();
    if (!canManageMembers(user, tenantId)) {
      throw forbidden("Endast ägaren kan byta kalenderlänken");
    }
    const version = await rotateCalendarFeed(tenantId);
    return NextResponse.json({ url: calendarFeedUrl(tenantId, version) });
  } catch (error) {
    return handleRouteError(req, error, "Det gick inte att byta länken");
  }
}
