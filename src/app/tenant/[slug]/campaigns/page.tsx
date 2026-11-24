import Link from "next/link";
import { redirect } from "next/navigation";
import { canDeleteOwnAccount } from "@/database/users";
import {
  CAMPAIGNS_PATH,
  NEW_CAMPAIGN_PATH,
  ONBOARDING_PATH,
  WORKSPACE_NAV_ITEMS,
} from "@/lib/navigation";
import { Plus, SearchX } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import SlugStatusNotice from "@/components/workspace/SlugStatusNotice";
import CampaignForm from "@/components/campaigns/CampaignForm";
import CampaignList from "@/components/campaigns/CampaignList";
import { ROOT_DOMAIN, rootUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";
import { getTenantDashboard } from "@/database/tenants";
import { buttonPrimary } from "@/utils/styles";
import StatusCard from "@/components/ui/StatusCard";

export default async function DashboardPage({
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
          <a href={rootUrl("/workspaces")} className={buttonPrimary}>
            Till dina arbetsytor
          </a>
        }
      >
        {slug}.{ROOT_DOMAIN}
      </StatusCard>
    );
  }

  const isOwner = user.memberships.some(
    (m) => m.slug === slug && m.role === "OWNER",
  );
  if (!tenant.onboardedAt && isOwner) redirect(ONBOARDING_PATH);

  const hasCampaigns = tenant.campaigns.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title={tenant.name}
        subtitle="Arbetsyta"
        homeHref={CAMPAIGNS_PATH}
        navItems={WORKSPACE_NAV_ITEMS}
        email={user.email}
        canSwitchWorkspace={user.memberships.length > 1}
        canDeleteAccount={await canDeleteOwnAccount(user)}
        adminHref={isSuperAdmin(user) ? rootUrl("/admin") : undefined}
      />

      <PageWrapper>
        <SlugStatusNotice
          slug={tenant.slug}
          requestedSlug={tenant.requestedSlug}
          slugStatus={tenant.slugStatus}
        />
        {hasCampaigns ? (
          <>
            <PageHeader
              title="Kampanjer"
              action={
                <Link href={NEW_CAMPAIGN_PATH} className={buttonPrimary}>
                  <Plus className="h-4 w-4" />
                  Ny kampanj
                </Link>
              }
            />
            <CampaignList campaigns={tenant.campaigns} />
          </>
        ) : (
          <>
            <PageHeader title="Skapa din första kampanj" />
            <CampaignForm />
          </>
        )}
      </PageWrapper>

      <Footer />
    </div>
  );
}
