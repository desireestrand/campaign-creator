"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ExternalLink, Link2, Send } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PlatformIcon from "@/components/campaigns/PlatformIcon";
import { PLATFORM_LABELS } from "@/lib/campaignOptions";
import {
  PLATFORM_PROVIDER,
  PROVIDER_LABELS,
  type PublicationView,
  type PublishPlatform,
  type SocialAccountView,
} from "@/lib/publishing/channels";
import { parseErrorResponse } from "@/utils/error";
import {
  badgeDanger,
  badgeNeutral,
  badgeSuccess,
  buttonGhost,
  buttonPrimary,
  buttonSm,
} from "@/utils/styles";

const timeFormat = new Intl.DateTimeFormat("sv-SE", {
  dateStyle: "medium",
  timeStyle: "short",
});

/**
 * Publish action for the editor's channel header: a status badge and a
 * button that opens a confirm dialog. Unsaved changes are saved first.
 */
export default function PublishButton({
  campaignId,
  platform,
  account,
  publication,
  dirty,
  onSave,
  onPublished,
}: {
  campaignId: string;
  platform: PublishPlatform;
  account: SocialAccountView | undefined;
  publication: PublicationView | undefined;
  dirty: boolean;
  /** Saves this channel's changes; resolves false if saving failed. */
  onSave: () => Promise<boolean>;
  onPublished: (publication: PublicationView) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const label = PLATFORM_LABELS[platform];

  if (!account) {
    return (
      <Link
        href="/settings"
        title={`Anslut ${PROVIDER_LABELS[PLATFORM_PROVIDER[platform]]} för att publicera direkt på ${label}`}
        className={`${buttonGhost} ${buttonSm}`}
      >
        <Link2 className="h-3 w-3" aria-hidden />
        Anslut
      </Link>
    );
  }

  const published = publication?.status === "PUBLISHED";
  const failed = publication?.status === "FAILED";

  function openDialog() {
    setError(failed && publication.error ? publication.error : "");
    setOpen(true);
  }

  async function publish() {
    setPending(true);
    setError("");
    try {
      if (dirty && !(await onSave())) {
        throw new Error("Ändringarna kunde inte sparas");
      }
      const res = await fetch(`/api/campaigns/${campaignId}/publish`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform }),
      });
      if (!res.ok) {
        throw new Error(await parseErrorResponse(res, "Kunde inte publicera"));
      }
      const { publication: result } = (await res.json()) as {
        publication: PublicationView;
      };
      onPublished(result);
      if (result.status === "PUBLISHED") setOpen(false);
      else setError(result.error ?? "Publiceringen misslyckades");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte publicera");
    } finally {
      setPending(false);
    }
  }

  const when = publication && timeFormat.format(new Date(publication.createdAt));

  return (
    <>
      <button
        type="button"
        onClick={openDialog}
        className={`${published ? buttonGhost : buttonPrimary} ${buttonSm}`}
      >
        <Send className="h-3 w-3" aria-hidden />
        {published ? "Publicera igen" : "Publicera"}
      </button>

      {published &&
        (publication.permalink ? (
          <a
            href={publication.permalink}
            target="_blank"
            rel="noreferrer"
            title={`Publicerad ${when} – visa inlägget`}
            className={`${badgeSuccess} hover:underline`}
          >
            <Check className="h-3 w-3" aria-hidden />
            Publicerad
            <ExternalLink className="h-3 w-3" aria-hidden />
          </a>
        ) : (
          <span
            title={`Publicerad ${when}${publication.demo ? " (demo)" : ""}`}
            className={badgeSuccess}
          >
            <Check className="h-3 w-3" aria-hidden />
            Publicerad
          </span>
        ))}
      {failed && (
        <span title={publication.error ?? undefined} className={badgeDanger}>
          <AlertTriangle className="h-3 w-3" aria-hidden />
          Misslyckades
        </span>
      )}

      <ConfirmModal
        isOpen={open}
        variant="primary"
        title={`Publicera på ${label}`}
        confirmText={dirty ? "Spara och publicera" : "Publicera"}
        pending={pending}
        onConfirm={publish}
        onClose={() => setOpen(false)}
      >
        <div className="flex items-center gap-2.5 rounded-lg border border-gray-200 px-3 py-2.5">
          <PlatformIcon platform={platform} size="sm" />
          <span className="min-w-0 flex-1 truncate font-medium text-gray-900">
            {account.name}
          </span>
          {account.demo && <span className={badgeNeutral}>Demo</span>}
        </div>

        <ErrorMessage message={error} />
      </ConfirmModal>
    </>
  );
}
