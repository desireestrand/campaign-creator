import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import PageHeader from "@/components/layout/PageHeader";
import WorkspaceProfileForm from "@/components/workspace/WorkspaceProfileForm";
import { getTenantProfile } from "@/database/tenants";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { toProfileFormValues } from "@/lib/profileFormValues";
import { getCurrentUser } from "@/middleware/auth";

export const metadata: Metadata = { title: "Kom igång" };

export default function OnboardingPage(
  props: Parameters<typeof OnboardingPageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <OnboardingPageContent {...props} />
    </Suspense>
  );
}

async function OnboardingPageContent({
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
    <WorkspaceShell
      user={user}
      workspace={{
        tenantId: tenant.id,
        slug: tenant.slug,
        name: tenant.name,
        avatarUrl: tenant.avatarUrl,
        brandColors: tenant.brandColors,
      }}
      showNav={false}
      width="wide"
    >
      <PageHeader title="Kom igång" />
      <WorkspaceProfileForm
        name={tenant.name}
        initialProfile={toProfileFormValues(tenant)}
        onboarding
      />
    </WorkspaceShell>
  );
}
