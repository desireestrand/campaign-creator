import { LinkIcon } from "lucide-react";
import AcceptInviteForm from "@/components/AcceptInviteForm";
import StatusCard from "@/components/StatusCard";
import { rootUrl } from "@/lib/domain";
import { getOpenInvite } from "@/database/invites";
import { buttonPrimary } from "@/utils/styles";

export default async function AcceptInvitePage({ params }) {
  const { slug, token } = await params;
  const invite = await getOpenInvite(token);

  if (!invite || invite.tenant.slug !== slug) {
    return (
      <StatusCard
        icon={LinkIcon}
        title="Länken har gått ut"
        action={
          <a href={rootUrl("/auth/login")} className={buttonPrimary}>
            Gå till inloggning
          </a>
        }
      >
        Be ägaren av arbetsytan om en ny inbjudan.
      </StatusCard>
    );
  }

  return (
    <AcceptInviteForm
      token={invite.token}
      email={invite.email}
      tenantName={invite.tenant.name}
      hasAccount={invite.hasAccount}
    />
  );
}
