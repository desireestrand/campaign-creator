import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import TeamInviteManager from "@/components/workspace/TeamInviteManager";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import {
  canAccessWorkspace,
  canManageMembers,
  getCurrentUser,
} from "@/middleware/auth";
import { getTenantTeam } from "@/database/tenants";

export const metadata: Metadata = { title: "Team" };

export default function TeamPage(props: Parameters<typeof TeamPageContent>[0]) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <TeamPageContent {...props} />
    </Suspense>
  );
}

async function TeamPageContent({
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

  const tenant = await getTenantTeam(slug);
  if (!tenant) redirect(rootUrl("/auth/login"));

  const canManageTeam = canManageMembers(user, tenant.id);
  const membership = user.memberships.find((m) => m.slug === slug);

  return (
    <WorkspaceShell
      user={user}
      workspace={membership ?? { tenantId: tenant.id, slug, name: tenant.name }}
    >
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
    </WorkspaceShell>
  );
}
