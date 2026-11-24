import { LinkIcon } from "lucide-react";
import AcceptInviteForm from "@/components/auth/AcceptInviteForm";
import StatusCard from "@/components/ui/StatusCard";
import { rootUrl } from "@/lib/domain";
import { getOpenInvite } from "@/database/invites";
import { buttonPrimary } from "@/utils/styles";

type PageProps = {
  params: Promise<{ slug: string; token: string }>;
};

export default async function AcceptInvitePage({ params }: PageProps) {
  const { slug, token } = await params;
  const invite = await getOpenInvite(token);
  const tenant = invite?.tenants.find((t) => t.slug === slug);

  if (!invite || !tenant) {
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
      token={token}
      email={invite.email}
      tenantName={tenant.name}
    />
  );
}