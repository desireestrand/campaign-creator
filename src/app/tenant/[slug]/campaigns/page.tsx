import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NEW_CAMPAIGN_PATH, ONBOARDING_PATH } from "@/lib/navigation";
import { Plus, SearchX } from "lucide-react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import CampaignForm from "@/components/campaigns/CampaignForm";
import CampaignList from "@/components/campaigns/CampaignList";
import { workspaceHost, rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";
import { getTenantDashboard } from "@/database/tenants";
import PageHeader from "@/components/layout/PageHeader";
import { buttonLg, buttonPrimary } from "@/utils/styles";
import StatusCard from "@/components/ui/StatusCard";

export const metadata: Metadata = { title: "Kampanjer" };

export default function DashboardPage(
  props: Parameters<typeof DashboardPageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <DashboardPageContent {...props} />
    </Suspense>
  );
}

async function DashboardPageContent({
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

  const tenant = await getTenantDashboard(slug);
  if (!tenant) {
    return (
      <StatusCard
        icon={SearchX}
        title="Arbetsytan hittades inte"
        action={
          <a
            href={rootUrl("/workspaces")}
            className={`${buttonPrimary} ${buttonLg}`}
          >
            Till dina arbetsytor
          </a>
        }
      >
        {workspaceHost(slug)}
      </StatusCard>
    );
  }

  const isOwner = user.memberships.some(
    (m) => m.slug === slug && m.role === "OWNER",
  );
  if (!tenant.onboardedAt && isOwner) redirect(ONBOARDING_PATH);

  const hasCampaigns = tenant.campaigns.length > 0;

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
      width={hasCampaigns ? "default" : "narrow"}
    >
      {hasCampaigns ? (
        <PageHeader
          title="Kampanjer"
          count={tenant.campaigns.length}
          action={
            <Link
              href={NEW_CAMPAIGN_PATH}
              className={`${buttonPrimary} ${buttonLg}`}
            >
              <Plus className="h-4 w-4" aria-hidden />
              Ny kampanj
            </Link>
          }
        />
      ) : (
        <PageHeader title="Skapa din första kampanj" />
      )}

      {hasCampaigns ? (
        <CampaignList campaigns={tenant.campaigns} />
      ) : (
        <CampaignForm />
      )}
    </WorkspaceShell>
  );
}
