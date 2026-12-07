import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import AdSettingsForm from "@/components/settings/AdSettingsForm";
import SocialConnections from "@/components/settings/SocialConnections";
import {
  getMetaAdAccountViews,
  getMetaPageViews,
  getSocialAccountViews,
} from "@/database/socialAccounts";
import { getTenantAdSettings } from "@/database/tenants";
import { isProvider } from "@/lib/publishing/channels";
import { resolveAppCredentials } from "@/lib/publishing/config";
import { requireSettingsContext, SETTINGS_SIDEBAR } from "./context";

export const metadata: Metadata = { title: "Publicering och annonser" };

export default function PublishingSettingsPage(
  props: Parameters<typeof PublishingSettingsContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PublishingSettingsContent {...props} />
    </Suspense>
  );
}

async function PublishingSettingsContent({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ connected?: string; connectError?: string }>;
}) {
  const { slug } = await params;
  const { connected, connectError } = await searchParams;
  const { user, tenantId, canEdit } = await requireSettingsContext(slug);

  const [accounts, metaPages, metaAdAccounts, metaApp, threadsApp, adSettings] =
    await Promise.all([
      getSocialAccountViews(tenantId),
      getMetaPageViews(tenantId),
      getMetaAdAccountViews(tenantId),
      resolveAppCredentials("meta"),
      resolveAppCredentials("threads"),
      getTenantAdSettings(tenantId),
    ]);

  return (
    <WorkspaceShell user={user} slug={slug} sidebar={SETTINGS_SIDEBAR}>
      <PageHeader title="Inställningar för publicering och annonser" />
      <SocialConnections
        initialAccounts={accounts}
        initialMetaPages={metaPages}
        initialMetaAdAccounts={metaAdAccounts}
        // DEMO: a provider without app credentials connects in demo mode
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
    </WorkspaceShell>
  );
}
