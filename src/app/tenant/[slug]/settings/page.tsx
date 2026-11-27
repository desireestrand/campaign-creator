import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import { getTenantAiSettings, getTenantIdBySlug } from "@/database/tenants";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { toAiSettingsView } from "@/lib/ai/settingsInput";
import {
  canAccessWorkspace,
  canManageMembers,
  getCurrentUser,
} from "@/middleware/auth";

export const metadata: Metadata = { title: "Inställningar" };

export default function WorkspaceSettingsPage(
  props: Parameters<typeof WorkspaceSettingsPageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <WorkspaceSettingsPageContent {...props} />
    </Suspense>
  );
}

async function WorkspaceSettingsPageContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) redirect(rootUrl("/workspaces"));

  const tenantId = await getTenantIdBySlug(slug);
  const ai = tenantId ? await getTenantAiSettings(tenantId) : null;
  if (!tenantId || !ai) redirect(rootUrl("/workspaces"));

  const membership = user.memberships.find((m) => m.slug === slug);

  return (
    <WorkspaceShell
      user={user}
      workspace={membership ?? { tenantId, slug, name: slug }}
    >
      <PageHeader title="Inställningar" />
      <AiSettingsForm
        endpoint="/api/workspace/ai"
        initial={toAiSettingsView(ai)}
        canEdit={canManageMembers(user, tenantId)}
        defaultModelLabel="Plattformens standard"
        noKeyHint="Plattformens nyckel"
      />
    </WorkspaceShell>
  );
}
