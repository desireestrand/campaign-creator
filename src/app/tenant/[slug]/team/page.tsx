import { redirect } from "next/navigation";
import { WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import PageHeader from "@/components/PageHeader";
import PageWrapper from "@/components/PageWrapper";
import TeamInviteManager from "@/components/TeamInviteManager";
import { ROOT_DOMAIN, rootUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  canManageMembers,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";
import { getTenantTeam } from "@/database/tenants";

export default async function TeamPage({ params }) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) {
    redirect(rootUrl("/workspaces"));
  }

  const tenant = await getTenantTeam(slug);
  if (!tenant) redirect(rootUrl("/auth/login"));

  const canManageTeam = canManageMembers(user, tenant.id);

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
        <PageHeader title="Team" />

        <TeamInviteManager
          slug={slug}
          currentUserEmail={user.email ?? ""}
          canManageTeam={canManageTeam}
          members={tenant.users.map((u) => ({
            ...u,
            createdAt: u.createdAt.toISOString(),
          }))}
          pendingInvites={
            canManageTeam
              ? tenant.invites.map((i) => ({
                  ...i,
                  expiresAt: i.expiresAt.toISOString(),
                }))
              : []
          }
        />
      </PageWrapper>

      <Footer />
    </div>
  );
}
