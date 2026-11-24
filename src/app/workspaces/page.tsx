import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import WorkspacePicker from "@/components/workspace/WorkspacePicker";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { getTenantBranding } from "@/database/tenants";
import { tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";

export const metadata: Metadata = { title: "Välj arbetsyta · Flöda" };

// Session data is read inside Suspense so the page shell can render instantly.
export default function WorkspacesPage() {
  return (
    <Suspense fallback={null}>
      <Workspaces />
    </Suspense>
  );
}

async function Workspaces() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");
  if (isSuperAdmin(user)) redirect("/admin");
  if (user.memberships.length === 1) {
    redirect(tenantUrl(user.memberships[0].slug, CAMPAIGNS_PATH));
  }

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
