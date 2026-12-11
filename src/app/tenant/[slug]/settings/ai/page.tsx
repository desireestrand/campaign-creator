import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import AiUsageCard from "@/components/settings/AiUsageCard";
import { getTenantAiSettings } from "@/database/tenants";
import { toAiSettingsView } from "@/lib/ai/settingsInput";
import { getAiUsageView } from "@/lib/ai/usage";
import { rootUrl } from "@/lib/domain";
import { requireSettingsContext, SETTINGS_SIDEBAR } from "../context";

export const metadata: Metadata = { title: "AI" };

export default function AiSettingsPage(
  props: Parameters<typeof AiSettingsContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AiSettingsContent {...props} />
    </Suspense>
  );
}

async function AiSettingsContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { user, tenantId, canEdit } = await requireSettingsContext(slug);
  const [ai, usage] = await Promise.all([
    getTenantAiSettings(tenantId),
    getAiUsageView(tenantId),
  ]);
  if (!ai) redirect(rootUrl("/workspaces"));

  return (
    <WorkspaceShell user={user} slug={slug} sidebar={SETTINGS_SIDEBAR}>
      <PageHeader title="Inställningar för AI" />
      <AiSettingsForm
        endpoint="/api/workspace/ai"
        initial={toAiSettingsView(ai)}
        canEdit={canEdit}
        defaultModelLabel="Plattformens standard"
        noKeyHint="Plattformens nyckel"
      />
      <AiUsageCard usage={usage} />
    </WorkspaceShell>
  );
}
