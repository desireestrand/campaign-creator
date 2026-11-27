import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import CampaignForm from "@/components/campaigns/CampaignForm";
import { getTenantProfile } from "@/database/tenants";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";

export const metadata: Metadata = { title: "Ny kampanj" };

export default function NewCampaignPage(
  props: Parameters<typeof NewCampaignPageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <NewCampaignPageContent {...props} />
    </Suspense>
  );
}

async function NewCampaignPageContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) redirect(rootUrl("/workspaces"));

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
      slugNotice={false}
    >
      <PageHeader title="Ny kampanj" />
      <CampaignForm />
    </WorkspaceShell>
  );
}
