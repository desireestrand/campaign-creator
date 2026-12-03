import { Suspense } from "react";
import type { Metadata } from "next";
import LoadingSpinner from "@/components/ui/LoadingSpinner";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, SearchX } from "lucide-react";
import VisualEditor from "@/components/campaigns/VisualEditor";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";
import { getCampaignForEditor, getCampaignTitle } from "@/database/campaigns";
import { getTenantAdSettings, getTenantIdBySlug } from "@/database/tenants";
import { DEFAULT_AD_SETTINGS } from "@/validators/adSettingsValidator";
import {
  getLatestPublications,
  getSocialAccountViews,
} from "@/database/socialAccounts";
import { buttonLg, buttonPrimary } from "@/utils/styles";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import StatusCard from "@/components/ui/StatusCard";

type EditorParams = { params: Promise<{ slug: string; id: string }> };

export async function generateMetadata({
  params,
}: EditorParams): Promise<Metadata> {
  const { slug, id } = await params;
  const user = await getCurrentUser();
  const title =
    user && canAccessWorkspace(user, slug)
      ? await getCampaignTitle(slug, id)
      : null;
  return { title: title ?? "Kampanj" };
}

export default function EditorPage(
  props: Parameters<typeof EditorPageContent>[0],
) {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <EditorPageContent {...props} />
    </Suspense>
  );
}

async function EditorPageContent({
  params,
}: {
  params: Promise<{ slug: string; id: string }>;
}) {
  const { slug, id } = await params;
  const user = await getCurrentUser();
  if (!user) redirect(workspaceLoginUrl(slug));
  if (!canAccessWorkspace(user, slug)) {
    redirect(rootUrl("/workspaces"));
  }

  const campaign = await getCampaignForEditor(slug, id);
  if (!campaign) {
    return (
      <StatusCard
        icon={SearchX}
        title="Kampanjen hittades inte"
        action={
          <Link
            href={CAMPAIGNS_PATH}
            className={`${buttonPrimary} ${buttonLg}`}
          >
            <ArrowLeft className="h-4 w-4" />
            Till kampanjer
          </Link>
        }
      >
        Den kan ha raderats.
      </StatusCard>
    );
  }

  const tenantId = await getTenantIdBySlug(slug);
  const [socialAccounts, publications, adSettings] = await Promise.all([
    tenantId ? getSocialAccountViews(tenantId) : [],
    getLatestPublications(campaign.id),
    tenantId ? getTenantAdSettings(tenantId) : DEFAULT_AD_SETTINGS,
  ]);

  return (
    <VisualEditor
      campaign={campaign}
      socialAccounts={socialAccounts}
      initialPublications={publications}
      adDefaults={{
        defaultDailyBudget: adSettings.defaultDailyBudget,
        defaultDeliveryMode: adSettings.defaultDeliveryMode,
      }}
    />
  );
}
