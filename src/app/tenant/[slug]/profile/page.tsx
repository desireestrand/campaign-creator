import { redirect } from "next/navigation";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import PageWrapper from "@/components/PageWrapper";
import WorkspaceProfileForm from "@/components/WorkspaceProfileForm";
import { ROOT_DOMAIN, rootUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";
import { getTenantProfile } from "@/database/tenants";

export const metadata = { title: "Varumärkesprofil · Flöda" };

export default async function ProfilePage({ params }) {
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
        homeHref="/dashboard"
        navItems={WORKSPACE_NAV_ITEMS}
        email={user.email}
        canSwitchWorkspace={user.memberships.length > 1}
        canDeleteAccount={!isSuperAdmin(user)}
        adminHref={isSuperAdmin(user) ? rootUrl("/admin") : undefined}
      />

      <PageWrapper className="max-w-3xl">
        <PageHeader title="Varumärkesprofil" />

        <WorkspaceProfileForm
          name={tenant.name}
          initialProfile={{
            avatarUrl: tenant.avatarUrl,
            website: tenant.website ?? "",
            senderEmail: tenant.senderEmail ?? "",
            handles: tenant.handles ?? {},
            brandColors: tenant.brandColors,
            brandDescription: tenant.brandDescription ?? "",
            targetAudience: tenant.targetAudience ?? "",
            toneOfVoice: tenant.toneOfVoice ?? "",
            forbiddenWords: tenant.forbiddenWords ?? [],
            preferredCtaStyle: tenant.preferredCtaStyle ?? "",
          }}
        />
      </PageWrapper>

      <Footer />
    </div>
  );
}
