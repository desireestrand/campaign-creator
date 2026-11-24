import { redirect } from "next/navigation";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { SearchX } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import PageWrapper from "@/components/PageWrapper";
import CampaignForm from "@/components/CampaignForm";
import CampaignList from "@/components/CampaignList";
import { ROOT_DOMAIN, rootUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";
import { getTenantDashboard } from "@/database/tenants";
import { buttonPrimary } from "@/utils/styles";
import StatusCard from "@/components/StatusCard";

export default async function DashboardPage({ params }) {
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

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title={tenant.name}
        subtitle="Arbetsyta"
        homeHref="/dashboard"
        navItems={WORKSPACE_NAV_ITEMS}
        email={user.email}
        canSwitchWorkspace={user.memberships.length > 1}
        canDeleteAccount={!isSuperAdmin(user)}
        adminHref={isSuperAdmin(user) ? rootUrl("/admin") : undefined}
      />

      <PageWrapper>
        <PageHeader title="Kampanjer" />
        <CampaignForm defaultOrgName={tenant.name} brandDefaults={tenant} />
        <CampaignList campaigns={tenant.campaigns} />
      </PageWrapper>

      <Footer />
    </div>
  );
}
