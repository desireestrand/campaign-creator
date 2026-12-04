import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import PerformanceDashboard, {
  type PerformanceSection,
} from "@/components/workspace/PerformanceDashboard";
import { getTenantIdBySlug } from "@/database/tenants";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { PERFORMANCE_NAV } from "@/lib/navigation";
import { getStoredInsights } from "@/lib/publishing/insights";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";

const TITLES: Record<PerformanceSection, string> = {
  posts: "Resultat av inlägg",
  tests: "Resultat av A/B-tester",
};

/** Shared body of the Resultat pages; the sidebar switches section and keeps ?campaign=. */
export default async function PerformanceView({
  params,
  searchParams,
  section,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ campaign?: string }>;
  section: PerformanceSection;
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
    <WorkspaceShell
      user={user}
      slug={slug}
      width="full"
      sidebar={{ items: PERFORMANCE_NAV, label: "Resultat", keepQuery: true }}
    >
      <PageHeader title={TITLES[section]} />
      <PerformanceDashboard
        section={section}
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
