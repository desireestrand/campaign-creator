import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, SearchX } from "lucide-react";
import VisualEditor from "@/components/VisualEditor";
import { rootUrl, workspaceLoginUrl } from "@/lib/domain";
import { canAccessWorkspace, getCurrentUser } from "@/middleware/auth";
import { getCampaignForEditor } from "@/database/campaigns";
import { buttonPrimary } from "@/utils/styles";
import StatusCard from "@/components/StatusCard";

export default async function EditorPage({ params }) {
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
          <Link href="/dashboard" className={buttonPrimary}>
            <ArrowLeft className="h-4 w-4" />
            Till kampanjer
          </Link>
        }
      >
        Den kan ha raderats.
      </StatusCard>
    );
  }

  return <VisualEditor campaign={campaign} />;
}
