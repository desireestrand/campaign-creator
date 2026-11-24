import { Clock, Info } from "lucide-react";
import type { SlugStatus } from "@prisma/client";
import { ROOT_DOMAIN } from "@/lib/domain";

interface Props {
  slug: string;
  requestedSlug: string | null;
  slugStatus: SlugStatus;
}

const host = (slug: string) => `${slug}.${ROOT_DOMAIN}`;

export default function SlugStatusNotice({
  slug,
  requestedSlug,
  slugStatus,
}: Props) {
  if (slugStatus === "APPROVED" || !requestedSlug) return null;

  const pending = slugStatus === "PENDING";
  const Icon = pending ? Clock : Info;

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${
        pending
          ? "border-amber-200 bg-amber-50 text-amber-900"
          : "border-gray-200 bg-white text-gray-700"
      }`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <p>
        {pending ? (
          <>
            Er adress{" "}
            <span className="break-all font-mono font-medium">
              {host(requestedSlug)}
            </span>{" "}
            väntar på godkännande. Tills dess når ni arbetsytan på{" "}
            <span className="break-all font-mono font-medium">{host(slug)}</span>
            .
          </>
        ) : (
          <>
            Adressen{" "}
            <span className="break-all font-mono font-medium">
              {host(requestedSlug)}
            </span>{" "}
            kunde inte godkännas. Arbetsytan nås på{" "}
            <span className="break-all font-mono font-medium">{host(slug)}</span>
            . Kontakta oss om ni vill byta adress.
          </>
        )}
      </p>
    </div>
  );
}
