import { TimerOff } from "lucide-react";
import type { Metadata } from "next";
import AcceptInviteForm from "@/components/auth/AcceptInviteForm";
import StatusCard from "@/components/ui/StatusCard";
import { rootUrl } from "@/lib/domain";
import { getOpenInvite } from "@/database/invites";
import { buttonLg, buttonPrimary } from "@/utils/styles";

type PageProps = {
  params: Promise<{ slug: string; token: string }>;
};

export const metadata: Metadata = { title: "Inbjudan" };

export default async function AcceptInvitePage({ params }: PageProps) {
  const { slug, token } = await params;
  const invite = await getOpenInvite(token);
  const tenant = invite?.tenants.find((t) => t.slug === slug);

  if (!invite || !tenant) {
    return (
      <StatusCard
        icon={TimerOff}
        title="Länken har gått ut"
        action={
          <a
            href={rootUrl("/auth/login")}
            className={`${buttonPrimary} ${buttonLg}`}
          >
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
