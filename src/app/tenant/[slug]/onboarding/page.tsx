import { redirect } from "next/navigation";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import PageWrapper from "@/components/layout/PageWrapper";
import SlugStatusNotice from "@/components/workspace/SlugStatusNotice";
import WorkspaceProfileForm from "@/components/workspace/WorkspaceProfileForm";
import { canDeleteOwnAccount } from "@/database/users";
import { getTenantProfile } from "@/database/tenants";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { toProfileFormValues } from "@/lib/profileFormValues";
import { getCurrentUser } from "@/middleware/auth";
import { mutedText, pageTitle } from "@/utils/styles";

export const metadata = { title: "Kom igång · Flöda" };

export default async function OnboardingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));

  const membership = user.memberships.find((m) => m.slug === slug);
  if (!membership) redirect(rootUrl("/workspaces"));

  const tenant = await getTenantProfile(slug);
  if (!tenant) redirect(rootUrl("/workspaces"));
  if (tenant.onboardedAt || membership.role !== "OWNER") {
    redirect(CAMPAIGNS_PATH);
  }

  return (
    <div className="flex min-h-screen flex-col bg-gray-50">
      <Header
        title={tenant.name}
        subtitle="Kom igång"
        homeHref={CAMPAIGNS_PATH}
        email={user.email}
        canSwitchWorkspace={user.memberships.length > 1}
        canDeleteAccount={await canDeleteOwnAccount(user)}
      />

      <PageWrapper className="max-w-3xl">
        <div className="space-y-2">
          <h1 className={pageTitle}>Välkommen till Flöda!</h1>
          <p className={`max-w-2xl ${mutedText}`}>
            Börja med att berätta om ert varumärke och välj vilka kanaler ni
            använder. Allt här används när AI:n skriver era kampanjer, så ju
            mer ni fyller i, desto bättre blir texterna.
          </p>
        </div>

        <SlugStatusNotice
          slug={tenant.slug}
          requestedSlug={tenant.requestedSlug}
          slugStatus={tenant.slugStatus}
        />

        <WorkspaceProfileForm
          name={tenant.name}
          initialProfile={toProfileFormValues(tenant)}
          onboarding
        />
      </PageWrapper>

      <Footer />
    </div>
  );
}
