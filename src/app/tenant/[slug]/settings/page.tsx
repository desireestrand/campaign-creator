import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import AdSettingsForm from "@/components/settings/AdSettingsForm";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import SocialConnections from "@/components/settings/SocialConnections";
import WorkspaceSlugForm from "@/components/settings/WorkspaceSlugForm";
import {
  getMetaAdAccountViews,
  getMetaPageViews,
  getSocialAccountViews,
} from "@/database/socialAccounts";
import { isProvider } from "@/lib/publishing/channels";
import { resolveAppCredentials } from "@/lib/publishing/config";
import {
  getTenantAdSettings,
  getTenantAiSettings,
  getTenantIdBySlug,
  getTenantSlugStatus,
} from "@/database/tenants";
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

  const canEdit = canManageMembers(user, tenantId);
  const [
    accounts,
    metaPages,
    metaAdAccounts,
    metaApp,
    threadsApp,
    slugState,
    adSettings,
  ] = await Promise.all([
    getSocialAccountViews(tenantId),
    getMetaPageViews(tenantId),
    getMetaAdAccountViews(tenantId),
    resolveAppCredentials("meta"),
    resolveAppCredentials("threads"),
    getTenantSlugStatus(slug),
    getTenantAdSettings(tenantId),
  ]);
  if (!slugState) redirect(rootUrl("/workspaces"));

  return (
    <WorkspaceShell
      user={user}
      slug={slug}
    >
      <PageHeader title="Inställningar" />
      <SocialConnections
        initialAccounts={accounts}
        initialMetaPages={metaPages}
        initialMetaAdAccounts={metaAdAccounts}
        demo={{ meta: !metaApp, threads: !threadsApp }}
        canEdit={canEdit}
        connected={connected && isProvider(connected) ? connected : null}
        connectError={connectError?.slice(0, 300) ?? null}
      />
      <AdSettingsForm
        initial={adSettings}
        pageName={accounts.find((a) => a.platform === "FACEBOOK")?.name ?? null}
        canEdit={canEdit}
      />
      <AiSettingsForm
        endpoint="/api/workspace/ai"
        initial={toAiSettingsView(ai)}
        canEdit={canEdit}
        defaultModelLabel="Plattformens standard"
        noKeyHint="Plattformens nyckel"
      />
      <WorkspaceSlugForm initial={slugState} canEdit={canEdit} />
    </WorkspaceShell>
  );
}
