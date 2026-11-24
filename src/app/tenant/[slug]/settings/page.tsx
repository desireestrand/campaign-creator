import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageHeader from "@/components/layout/PageHeader";
import PageWrapper from "@/components/layout/PageWrapper";
import AiSettingsForm from "@/components/settings/AiSettingsForm";
import { canDeleteOwnAccount } from "@/database/users";
import { getTenantAiSettings, getTenantIdBySlug } from "@/database/tenants";
import { CAMPAIGNS_PATH, WORKSPACE_NAV_ITEMS } from "@/lib/navigation";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { toAiSettingsView } from "@/lib/ai/settingsInput";
import {
  canAccessWorkspace,
  canManageMembers,
  getCurrentUser,
  isSuperAdmin,
} from "@/middleware/auth";

export const metadata = { title: "Inställningar · Flöda" };

export default async function WorkspaceSettingsPage({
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
  const canEdit = canManageMembers(user, tenantId);

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title={membership?.name ?? slug}
        subtitle="Arbetsyta"
        homeHref={CAMPAIGNS_PATH}
        navItems={WORKSPACE_NAV_ITEMS}
        email={user.email}
        canSwitchWorkspace={user.memberships.length > 1}
        canDeleteAccount={await canDeleteOwnAccount(user)}
        adminHref={isSuperAdmin(user) ? rootUrl("/admin") : undefined}
      />

      <PageWrapper className="max-w-3xl">
        <PageHeader title="Inställningar" />
        <AiSettingsForm
          endpoint="/api/workspace/ai"
          initial={toAiSettingsView(ai)}
          canEdit={canEdit}
          description={
            canEdit
              ? "Använd en egen AI-nyckel och modell för arbetsytan. Lämnar ni fälten tomma används plattformens standard."
              : "Endast ägaren kan ändra AI-inställningarna."
          }
          defaultModelLabel="Plattformens standard"
          noKeyHint="Ingen egen nyckel. Arbetsytan använder plattformens nyckel."
        />
      </PageWrapper>

      <Footer />
    </div>
  );
}
