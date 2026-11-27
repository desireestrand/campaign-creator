"use client";

import { useState } from "react";
import type { SlugStatus } from "@prisma/client";
import Notice from "@/components/ui/Notice";
import { ROOT_DOMAIN } from "@/lib/domain";
import { SLUG_NOTICE_COOKIE } from "@/lib/slugNotice";

interface Props {
  slug: string;
  requestedSlug: string | null;
  slugStatus: SlugStatus;
  dismissKey: string;
}

const host = (slug: string) => `${slug}.${ROOT_DOMAIN}`;

export default function SlugStatusNotice({
  slug,
  requestedSlug,
  slugStatus,
  dismissKey,
}: Props) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed || slugStatus === "APPROVED" || !requestedSlug) return null;

  function dismiss() {
    document.cookie = `${SLUG_NOTICE_COOKIE}=${encodeURIComponent(dismissKey)}; path=/; SameSite=Lax`;
    setDismissed(true);
  }

  const pending = slugStatus === "PENDING";

  return (
    <Notice
      tone={pending ? "warning" : "error"}
      className="mx-auto w-full max-w-156"
      onDismiss={dismiss}
    >
      <span className="font-mono font-semibold">{host(requestedSlug)}</span>{" "}
      {pending ? "väntar på godkännande." : "nekades."}{" "}
      <span className="font-normal opacity-80">
        Aktiv adress: <span className="font-mono">{host(slug)}</span>
      </span>
    </Notice>
  );
}
