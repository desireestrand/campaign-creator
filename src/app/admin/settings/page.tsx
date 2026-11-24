import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import PromptKeywordsForm from "@/components/settings/PromptKeywordsForm";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import StorageSettingsForm from "@/components/settings/StorageSettingsForm";
import { ADMIN_NAV_ITEMS } from "@/lib/navigation";
import { getCurrentUser, isSuperAdmin } from "@/middleware/auth";
import { canDeleteOwnAccount } from "@/database/users";
import { getAppSettings, getPlatformAiSettings } from "@/database/settings";
import { toAiSettingsView } from "@/lib/ai/settingsInput";
import { getStorageSettingsView } from "@/lib/storageSettings";

export const metadata = { title: "Inställningar · Superadmin" };

export default async function AdminSettingsPage() {
  const user = await getCurrentUser();
  if (!user || !isSuperAdmin(user)) redirect("/auth/login");

  const [settings, ai, storage] = await Promise.all([
    getAppSettings(),
    getPlatformAiSettings(),
    getStorageSettingsView(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title="Flöda"
        subtitle="Adminpanel"
        homeHref="/admin"
        navItems={ADMIN_NAV_ITEMS}
        email={user.email}
        canDeleteAccount={await canDeleteOwnAccount(user)}
      />

      <PageWrapper className="max-w-3xl">
        <PageHeader title="Inställningar" />
        <AiSettingsForm
          endpoint="/api/admin/settings/ai"
          initial={toAiSettingsView(ai)}
          description="Standard för alla arbetsytor. En arbetsyta kan ersätta nyckel och modell med egna under sina inställningar."
          defaultModelLabel="Automatiskt (Flash-Lite, sedan Flash)"
          noKeyHint="Ingen nyckel sparad. Plattformen använder GEMINI_API_KEY från servermiljön."
        />
        <PromptKeywordsForm initialKeywords={settings.promptKeywords} />
        <StorageSettingsForm initial={storage} />
      </PageWrapper>

      <Footer />
    </div>
  );
}
