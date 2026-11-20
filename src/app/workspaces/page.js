import { redirect } from "next/navigation";
import WorkspacePicker from "@/components/WorkspacePicker";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { getTenantBranding } from "@/database/tenants";

export const metadata = { title: "Välj arbetsyta · Flöda" };

export default async function WorkspacesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (isSuperAdmin(user)) redirect("/admin");

  const branding = await getTenantBranding(
    user.memberships.map((m) => m.tenantId),
  );

  return (
    <WorkspacePicker
      email={user.email}
      workspaces={user.memberships.map(({ tenantId, slug, name, role }) => ({
        slug,
        name,
        role,
        profile: branding[tenantId] ?? null,
      }))}
    />
  );
}
