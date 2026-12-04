import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import WorkspaceSlugForm from "@/components/settings/WorkspaceSlugForm";
import { getTenantSlugStatus } from "@/database/tenants";
import { rootUrl } from "@/lib/domain";
import { requireSettingsContext, SETTINGS_SIDEBAR } from "../context";

export const metadata: Metadata = { title: "Subdomän" };

export default function SubdomainSettingsPage(
  props: Parameters<typeof SubdomainSettingsContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <SubdomainSettingsContent {...props} />
    </Suspense>
  );
}

async function SubdomainSettingsContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, canEdit } = await requireSettingsContext(slug);
  const slugState = await getTenantSlugStatus(slug);
  if (!slugState) redirect(rootUrl("/workspaces"));

  return (
    <WorkspaceShell user={user} slug={slug} sidebar={SETTINGS_SIDEBAR}>
      <PageHeader title="Inställningar för subdomän" />
      <WorkspaceSlugForm initial={slugState} canEdit={canEdit} />
    </WorkspaceShell>
  );
}
