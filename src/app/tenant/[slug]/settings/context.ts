import "server-only";
import { redirect } from "next/navigation";
import { getTenantIdBySlug } from "@/database/tenants";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { SETTINGS_NAV } from "@/lib/navigation";
import {
  canAccessWorkspace,
  canManageMembers,
  getCurrentUser,
} from "@/middleware/auth";

export const SETTINGS_SIDEBAR = { items: SETTINGS_NAV, label: "Inställningar" };

/** Signed-in member of the workspace, or a redirect. */
export async function requireSettingsContext(slug: string) {
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) redirect(rootUrl("/workspaces"));

  const tenantId = await getTenantIdBySlug(slug);
  if (!tenantId) redirect(rootUrl("/workspaces"));

  return { user, tenantId, canEdit: canManageMembers(user, tenantId) };
}
