import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import StorageSettingsForm from "@/components/settings/StorageSettingsForm";
import PublishingSettingsForm from "@/components/settings/PublishingSettingsForm";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { getAppSettings, getPlatformAiSettings } from "@/database/settings";
import { toAiSettingsView } from "@/lib/ai/settingsInput";
import { getStorageSettingsView } from "@/lib/storageSettings";
import { getPublishingSettingsView } from "@/lib/publishing/config";
import PageHeader from "@/components/layout/PageHeader";

export const metadata: Metadata = { title: "Systeminställningar" };

export default function AdminSettingsPage() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <AdminSettingsPageContent />
    </Suspense>
  );
}

async function AdminSettingsPageContent() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const [settings, ai, storage, publishing] = await Promise.all([
    getAppSettings(),
    getPlatformAiSettings(),
    getStorageSettingsView(),
    getPublishingSettingsView(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Systeminställningar" />

      <div className="grid grid-cols-1 items-stretch gap-6 xl:grid-cols-2">
        <AiSettingsForm
          endpoint="/api/admin/settings/ai"
          initial={toAiSettingsView(ai)}
          initialPromptKeywords={settings.promptKeywords}
          defaultModelLabel="Automatiskt (Flash-Lite / Flash)"
          noKeyHint="Serverns Gemini-nycklar"
        />

        <StorageSettingsForm initial={storage} />

        <PublishingSettingsForm initial={publishing} />
      </div>
    </div>
  );
}
