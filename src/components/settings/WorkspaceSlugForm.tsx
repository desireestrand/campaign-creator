"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Globe, Loader2 } from "lucide-react";
import CardHeader from "@/components/ui/CardHeader";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field from "@/components/ui/Field";
import SlugInput from "@/components/ui/SlugInput";
import { workspaceHost } from "@/lib/domain";
import {
  requestWorkspaceSlug,
  type WorkspaceSlugState,
} from "@/utils/campaignService";
import {
  activeValue,
  badgeDanger,
  badgeWarn,
  buttonLg,
  buttonPrimary,
  cardClass,
  cardFooter,
  mutedText,
} from "@/utils/styles";

const cleanSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "");

/**
 * The workspace's subdomain. The owner can request a new one when nothing is
 * pending; an admin approves it. Same layout as the other settings cards.
 */
export default function WorkspaceSlugForm({
  initial,
  canEdit,
}: {
  initial: WorkspaceSlugState;
  canEdit: boolean;
}) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [slug, setSlug] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const pending =
    state.slugStatus === "PENDING" ? state.requestedSlug : null;
  const declined =
    state.slugStatus === "DECLINED" ? state.requestedSlug : null;
  const canRequest = canEdit && !pending;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSending(true);
    setError("");
    try {
      setState(await requestWorkspaceSlug(slug));
      setSlug("");
      router.refresh(); // shows the pending notice at the top of the page
    } catch (err) {
      setError(err instanceof Error ? err.message : "Något gick fel");
    } finally {
      setSending(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`${cardClass} flex flex-col overflow-hidden text-xs`}
    >
      <CardHeader
        title="Subdomän"
        icon={Globe}
        action={
          <>
            <span className={mutedText}>Aktiv:</span>
            <span
              title={workspaceHost(state.slug)}
              className={`${activeValue} max-w-48 truncate sm:max-w-72`}
            >
              {workspaceHost(state.slug)}
            </span>
          </>
        }
      />

      {(pending || canRequest) && (
        <div className="divide-y divide-gray-200">
          {error && (
            <div className="px-6 py-4">
              <ErrorMessage message={error} />
            </div>
          )}

          {pending ? (
            <Field
              label="Begärd subdomän"
              htmlFor="slug-pending"
              className="p-6"
              aside={<span className={badgeWarn}>Väntar på godkännande</span>}
            >
              <SlugInput id="slug-pending" value={pending} disabled readOnly />
            </Field>
          ) : (
            <Field
              label="Ny subdomän"
              htmlFor="slug-request"
              className="p-6"
              aside={
                declined ? (
                  <span className={badgeDanger}>
                    Nekad: <span className="font-mono">{declined}</span>
                  </span>
                ) : undefined
              }
            >
              <SlugInput
                id="slug-request"
                required
                maxLength={63}
                placeholder="t.ex. exempel"
                disabled={sending}
                value={slug}
                onChange={(e) => setSlug(cleanSlug(e.target.value))}
              />
            </Field>
          )}
        </div>
      )}

      {canRequest && (
        <div className={cardFooter}>
          <button
            type="submit"
            disabled={sending || slug.replace(/-/g, "").length < 2}
            className={`${buttonPrimary} ${buttonLg} ml-auto`}
          >
            {sending && (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            )}
            Skicka förfrågan
          </button>
        </div>
      )}
    </form>
  );
}
