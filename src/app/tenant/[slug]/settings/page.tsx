import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import SocialConnections from "@/components/settings/SocialConnections";
import {
  getMetaPageViews,
  getSocialAccountViews,
} from "@/database/socialAccounts";
import { isProvider } from "@/lib/publishing/channels";
import { resolveAppCredentials } from "@/lib/publishing/config";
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
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  /** Set by the OAuth callback when it redirects back here. */
  searchParams: Promise<{ connected?: string; connectError?: string }>;
}) {
  const { slug } = await params;
  const { connected, connectError } = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) redirect(rootUrl("/workspaces"));

  const tenantId = await getTenantIdBySlug(slug);
  const ai = tenantId ? await getTenantAiSettings(tenantId) : null;
  if (!tenantId || !ai) redirect(rootUrl("/workspaces"));

  const membership = user.memberships.find((m) => m.slug === slug);
  const canEdit = canManageMembers(user, tenantId);
  const [accounts, metaPages, metaApp, threadsApp] = await Promise.all([
    getSocialAccountViews(tenantId),
    getMetaPageViews(tenantId),
    resolveAppCredentials("meta"),
    resolveAppCredentials("threads"),
  ]);

  return (
    <WorkspaceShell
      user={user}
      workspace={membership ?? { tenantId, slug, name: slug }}
    >
      <PageHeader title="Inställningar" />
      <SocialConnections
        initialAccounts={accounts}
        initialMetaPages={metaPages}
        demo={{ meta: !metaApp, threads: !threadsApp }}
        canEdit={canEdit}
        connected={connected && isProvider(connected) ? connected : null}
        connectError={connectError?.slice(0, 300) ?? null}
      />
      <AiSettingsForm
        endpoint="/api/workspace/ai"
        initial={toAiSettingsView(ai)}
        canEdit={canEdit}
        defaultModelLabel="Plattformens standard"
        noKeyHint="Plattformens nyckel"
      />
    </WorkspaceShell>
  );
}
