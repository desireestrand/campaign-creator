import { redirect } from "next/navigation";
import { canDeleteOwnAccount } from "@/database/users";
import { CAMPAIGNS_PATH, WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import SlugStatusNotice from "@/components/workspace/SlugStatusNotice";
import WorkspaceProfileForm from "@/components/workspace/WorkspaceProfileForm";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { toProfileFormValues } from "@/lib/profileFormValues";
import {
  canAccessWorkspace,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";
import { getTenantProfile } from "@/database/tenants";

export const metadata = { title: "Varumärkesprofil · Flöda" };

export default async function ProfilePage({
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

      <PageWrapper className="max-w-3xl">
        <PageHeader title="Varumärkesprofil" />
        <SlugStatusNotice
          slug={tenant.slug}
          requestedSlug={tenant.requestedSlug}
          slugStatus={tenant.slugStatus}
        />

        <WorkspaceProfileForm
          name={tenant.name}
          initialProfile={toProfileFormValues(tenant)}
        />
      </PageWrapper>

      <Footer />
    </div>
  );
}
