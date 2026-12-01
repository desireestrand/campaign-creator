"use client";

import { useState, type FormEvent } from "react";
import type { MemberRole } from "@prisma/client";
import { useRouter } from "next/navigation";
import {
  Crown,
  Loader2,
  Mail,
  RefreshCw,
  Trash2,
  UserMinus,
  UserPlus,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import CardHeader from "@/components/ui/CardHeader";
import CopyButton from "@/components/ui/CopyButton";
import Field from "@/components/ui/Field";
import Notice from "@/components/ui/Notice";
import UserRow, { userListClass } from "@/components/ui/UserRow";
import {
  createTeamInvite,
  removeTeamMember,
  revokeTeamInvite,
  transferWorkspaceOwnership,
} from "@/utils/campaignService";
import { formatDate } from "@/utils/format";
import { tenantUrl } from "@/lib/domain";
import {
  badgeNeutral,
  badgeOwner,
  buttonDangerSoft,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  inputSingleClass,
} from "@/utils/styles";

export interface TeamMember {
  id: string;
  email: string;
  role: MemberRole;
  createdAt: string;
}

export interface PendingInvite {
  id: string;
  email: string;
  expiresAt: string;
}

type Generated =
  | { email: string; added: true; url?: undefined }
  | { email: string; url: string; added?: undefined };

type PendingAction =
  | { kind: "revoke"; invite: PendingInvite }
  | { kind: "remove"; member: TeamMember }
  | { kind: "transfer"; member: TeamMember };

const errorText = (err: unknown, fallback: string) =>
  err instanceof Error ? err.message : fallback;

export default function TeamInviteManager({
  slug,
  currentUserEmail,
  canManageTeam = false,
  members,
  pendingInvites,
}: {
  slug: string;
  currentUserEmail: string;
  canManageTeam?: boolean;
  members: TeamMember[];
  pendingInvites: PendingInvite[];
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState<Generated | null>(null);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  const currentOwner = members.find((m) => m.role === "OWNER");
  const youAreOwner = currentOwner?.email === currentUserEmail;

  async function sendInvite(inviteEmail: string) {
    const result = await createTeamInvite(inviteEmail);
    setGenerated(
      result.added
        ? { email: inviteEmail, added: true }
        : {
            email: inviteEmail,
            url: tenantUrl(slug, `/invite/${result.token}`),
          },
    );
    router.refresh();
  }

  async function handleNewLink(inv: PendingInvite) {
    setError("");
    try {
      await sendInvite(inv.email);
    } catch (err) {
      setError(errorText(err, "Kunde inte skapa en ny länk"));
    }
  }

  async function handleInvite(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setGenerated(null);
    try {
      await sendInvite(email);
      setEmail("");
    } catch (err) {
      setError(errorText(err, "Kunde inte skapa inbjudan"));
    } finally {
      setLoading(false);
    }
  }

  function openAction(action: PendingAction) {
    setActionError("");
    setPending(action);
  }

  async function handleConfirm() {
    if (!pending) return;
    setActionBusy(true);
    setActionError("");
    try {
      if (pending.kind === "revoke") {
        await revokeTeamInvite(pending.invite.id);
      } else if (pending.kind === "remove") {
        await removeTeamMember(pending.member.id);
      } else {
        await transferWorkspaceOwnership(pending.member.id);
      }
      setPending(null);
      router.refresh();
    } catch (err) {
      setActionError(errorText(err, "Åtgärden misslyckades"));
    } finally {
      setActionBusy(false);
    }
  }

  const modal = !pending
    ? null
    : pending.kind === "revoke"
      ? {
          title: "Återkalla inbjudan?",
          description: `Inbjudan till ${pending.invite.email} tas bort.`,
          confirmText: "Återkalla",
          variant: "danger" as const,
        }
      : pending.kind === "remove"
        ? {
            title: "Ta bort medlem?",
            description: `${pending.member.email} förlorar åtkomsten till arbetsytan.`,
            confirmText: "Ta bort",
            variant: "danger" as const,
          }
        : {
            title: "Överlåta ägarskapet?",
            description: youAreOwner
              ? `${pending.member.email} blir ny ägare och du blir medlem.`
              : `${pending.member.email} blir ny ägare${currentOwner ? ` och ${currentOwner.email} blir medlem` : ""}.`,
            confirmText: "Gör till ägare",
            variant: "primary" as const,
          };

  return (
    <div className="space-y-6 text-xs">
      {canManageTeam && (
        <section className={`${cardClass} overflow-hidden`}>
          <CardHeader title="Bjud in" icon={UserPlus} />

          <div className="space-y-4 p-6">
            <ErrorMessage message={error} />

            <form onSubmit={handleInvite}>
              <Field label="E-post" htmlFor="invite-email">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="invite-email"
                    type="email"
                    required
                    placeholder="t.ex. kollega@foretag.se"
                    disabled={loading}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={`${inputSingleClass} sm:flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={loading || !email.trim()}
                    className={buttonPrimary}
                  >
                    {loading ? (
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden
                      />
                    ) : (
                      <UserPlus className="h-3.5 w-3.5" aria-hidden />
                    )}
                    Bjud in
                  </button>
                </div>
              </Field>
            </form>

            {generated?.added && (
              <Notice tone="success">
                {generated.email} har lagts till i arbetsytan.
              </Notice>
            )}

            {generated?.url && (
              <Notice tone="info">
                <div className="space-y-2">
                  <div>Inbjudningslänk för {generated.email}</div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <code className="min-w-0 flex-1 truncate rounded-md border border-pink-100 bg-white px-2.5 py-1.5 font-mono font-normal text-gray-900">
                      {generated.url}
                    </code>
                    <CopyButton
                      text={generated.url}
                      label="Kopiera länk"
                      primary
                    />
                  </div>
                </div>
              </Notice>
            )}
          </div>
        </section>
      )}

      {canManageTeam && pendingInvites.length > 0 && (
        <section className={`${cardClass} overflow-hidden`}>
          <CardHeader
            title="Väntande inbjudningar"
            count={pendingInvites.length}
          />
          <ul className={userListClass}>
            {pendingInvites.map((inv) => (
              <UserRow
                key={inv.id}
                email={inv.email}
                icon={<Mail className="h-3.5 w-3.5" />}
                meta={`Går ut ${formatDate(inv.expiresAt)}`}
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => handleNewLink(inv)}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden />
                      Ny länk
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        openAction({ kind: "revoke", invite: inv })
                      }
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden />
                      Återkalla
                    </button>
                  </>
                }
              />
            ))}
          </ul>
        </section>
      )}

      <section className={`${cardClass} overflow-hidden`}>
        <CardHeader title="Medlemmar" count={members.length} />
        <ul className={userListClass}>
          {members.map((m) => (
            <UserRow
              key={m.id}
              email={m.email}
              badges={
                <>
                  {m.role === "OWNER" && (
                    <span className={badgeOwner}>Ägare</span>
                  )}
                  {m.email === currentUserEmail && (
                    <span className={badgeNeutral}>Du</span>
                  )}
                </>
              }
              meta={`Gick med ${formatDate(m.createdAt)}`}
              actions={
                canManageTeam &&
                m.role === "MEMBER" && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        openAction({ kind: "transfer", member: m })
                      }
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <Crown className="h-3.5 w-3.5" aria-hidden />
                      Gör till ägare
                    </button>
                    <button
                      type="button"
                      onClick={() => openAction({ kind: "remove", member: m })}
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <UserMinus className="h-3.5 w-3.5" aria-hidden />
                      Ta bort
                    </button>
                  </>
                )
              }
            />
          ))}
        </ul>
      </section>

      <ConfirmModal
        isOpen={!!modal}
        title={modal?.title ?? ""}
        description={modal?.description}
        confirmText={modal?.confirmText}
        variant={modal?.variant}
        pending={actionBusy}
        onConfirm={handleConfirm}
        onClose={() => setPending(null)}
      >
        <ErrorMessage message={actionError} />
      </ConfirmModal>
    </div>
  );
}
