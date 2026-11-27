import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import WorkspaceProfileForm from "@/components/workspace/WorkspaceProfileForm";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { toProfileFormValues } from "@/lib/profileFormValues";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";
import { getTenantProfile } from "@/database/tenants";

export const metadata: Metadata = { title: "Varumärkesprofil" };

export default function ProfilePage(
  props: Parameters<typeof ProfilePageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <ProfilePageContent {...props} />
    </Suspense>
  );
}

async function ProfilePageContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) {
    redirect(rootUrl("/workspaces"));
  }

  const tenant = await getTenantProfile(slug);
  if (!tenant) redirect(rootUrl("/workspaces"));

  return (
    <WorkspaceShell
      user={user}
      workspace={{
        tenantId: tenant.id,
        slug: tenant.slug,
        name: tenant.name,
        avatarUrl: tenant.avatarUrl,
        brandColors: tenant.brandColors,
      }}
      width="wide"
    >
      <PageHeader title="Varumärkesprofil" />
      <WorkspaceProfileForm
        name={tenant.name}
        initialProfile={toProfileFormValues(tenant)}
      />
    </WorkspaceShell>
  );
}
