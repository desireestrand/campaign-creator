import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import PerformanceDashboard from "@/components/workspace/PerformanceDashboard";
import { getTenantIdBySlug } from "@/database/tenants";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { getStoredInsights } from "@/lib/publishing/insights";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";

export const metadata: Metadata = { title: "Resultat" };

export default function PerformancePage(
  props: Parameters<typeof PerformancePageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PerformancePageContent {...props} />
    </Suspense>
  );
}

async function PerformancePageContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ campaign?: string }>;
}) {
  const { slug } = await params;
  const { campaign } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) redirect(rootUrl("/workspaces"));

  const tenantId = await getTenantIdBySlug(slug);
  if (!tenantId) redirect(rootUrl("/workspaces"));

  // Stored numbers render immediately; the dashboard syncs fresh ones on load.
  const publications = await getStoredInsights({ tenantId });

  return (
    <WorkspaceShell user={user} slug={slug}>
      <PageHeader
        title="Resultat"
        description="Räckvidd och engagemang för publicerade inlägg, och A/B-tester för Meta-annonser."
      />
      <PerformanceDashboard
        initialPublications={publications}
        initialCampaignId={
          campaign && publications.some((p) => p.campaignId === campaign)
            ? campaign
            : null
        }
      />
    </WorkspaceShell>
  );
}
