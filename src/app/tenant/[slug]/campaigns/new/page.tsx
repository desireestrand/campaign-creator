import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import CampaignForm from "@/components/campaigns/CampaignForm";
import { canDeleteOwnAccount } from "@/database/users";
import { getTenantProfile } from "@/database/tenants";
import { CAMPAIGNS_PATH, WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";
import { buttonSecondary } from "@/utils/styles";

export const metadata = { title: "Ny kampanj · Flöda" };

export default async function NewCampaignPage({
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

      <PageWrapper className="max-w-4xl">
        <PageHeader
          title="Kampanjer"
          action={
            <Link href={CAMPAIGNS_PATH} className={buttonSecondary}>
              <ArrowLeft className="h-4 w-4" />
              Alla kampanjer
            </Link>
          }
        />
        <CampaignForm />
      </PageWrapper>

      <Footer />
    </div>
  );
}
