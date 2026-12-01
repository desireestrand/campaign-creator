"use client";

import { useState, type FormEvent, type ReactNode } from "react";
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
  badgeDanger,
  badgeWarn,
  buttonPrimary,
  buttonSm,
  cardClass,
  mutedText,
} from "@/utils/styles";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-12 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-6 py-3">
      <span className={mutedText}>{label}</span>
      <div className="flex min-w-0 items-center gap-2">{children}</div>
    </div>
  );
}

const address = "min-w-0 truncate font-mono font-medium text-gray-900";

/**
 * Shows the workspace's subdomain and any pending request. The owner can ask
 * for a new one when nothing is pending; an admin approves it.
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

  const pending = state.slugStatus === "PENDING" && state.requestedSlug;
  const declined = state.slugStatus === "DECLINED" && state.requestedSlug;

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
    <section className={`${cardClass} overflow-hidden text-xs`}>
      <CardHeader title="Subdomän" icon={Globe} />
      <div className="divide-y divide-gray-200">
        <Row label="Nuvarande">
          <span className={address}>{workspaceHost(state.slug)}</span>
        </Row>

        {pending && (
          <Row label="Begärd">
            <span className={address}>{workspaceHost(pending)}</span>
            <span className={badgeWarn}>Väntar på godkännande</span>
          </Row>
        )}

        {declined && (
          <Row label="Senaste förfrågan">
            <span className={`${address} line-through`}>
              {workspaceHost(declined)}
            </span>
            <span className={badgeDanger}>Nekad</span>
          </Row>
        )}

        {!pending && canEdit && (
          <form onSubmit={handleSubmit} className="space-y-3 px-6 py-4">
            <ErrorMessage message={error} />
            <Field label="Ny subdomän" htmlFor="slug-request">
              <SlugInput
                id="slug-request"
                required
                maxLength={63}
                placeholder="t.ex. exempel"
                disabled={sending}
                value={slug}
                onChange={(e) =>
                  setSlug(
                    e.target.value
                      .toLowerCase()
                      .replace(/\s+/g, "-")
                      .replace(/[^a-z0-9-]/g, ""),
                  )
                }
              />
            </Field>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sending || slug.replace(/-/g, "").length < 2}
                className={`${buttonPrimary} ${buttonSm}`}
              >
                {sending && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                )}
                Skicka förfrågan
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
