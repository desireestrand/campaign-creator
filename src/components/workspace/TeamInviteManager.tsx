"use client";

import { useState, type FormEvent } from "react";
import type { MemberRole } from "@prisma/client";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Crown,
  Link2,
  Loader2,
  Mail,
  Trash2,
  X,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SectionTitle from "@/components/ui/SectionTitle";
import {
  createTeamInvite,
  removeTeamMember,
  revokeTeamInvite,
  transferWorkspaceOwnership,
} from "@/utils/campaignService";
import { tenantUrl } from "@/lib/domain";
import {
  badgeNeutral,
  badgeOwner,
  buttonDangerSoft,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  cardPad,
  inputClass,
} from "@/utils/styles";
import UserRow, { formatDate, userListClass } from "@/components/ui/UserRow";

export interface TeamMember {
  id: string;
  email: string;
  role: MemberRole;
  createdAt: string;
}

/** `id` is the invited user's id. */
export interface PendingInvite {
  id: string;
  email: string;
  expiresAt: string;
}

type Generated =
  | { email: string; added: true; url?: undefined }
  | { email: string; url: string; added?: undefined };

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
  const [copied, setCopied] = useState<string | null>(null);
  const [inviteToRevoke, setInviteToRevoke] = useState<PendingInvite | null>(
    null,
  );
  const [revoking, setRevoking] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState<TeamMember | null>(
    null,
  );
  const [removing, setRemoving] = useState(false);
  const [newOwner, setNewOwner] = useState<TeamMember | null>(null);
  const [transferring, setTransferring] = useState(false);

  const currentOwner = members.find((m) => m.role === "OWNER");
  const youAreOwner = currentOwner?.email === currentUserEmail;

  const inviteUrl = (token: string) => tenantUrl(slug, `/invite/${token}`);

  async function sendInvite(inviteEmail: string) {
    const result = await createTeamInvite(inviteEmail);
    setGenerated(
      result.added
        ? { email: inviteEmail, added: true }
        : { email: inviteEmail, url: inviteUrl(result.token) },
    );
    router.refresh();
  }

  async function handleNewLink(inv: PendingInvite) {
    setError("");
    try {
      await sendInvite(inv.email);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte skapa en ny länk",
      );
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
      setError(
        err instanceof Error
          ? err.message
          : "Vi kunde inte skapa inbjudan. Försök igen.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmRevoke() {
    if (!inviteToRevoke) return;
    setRevoking(true);
    try {
      await revokeTeamInvite(inviteToRevoke.id);
      setInviteToRevoke(null);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Kunde inte återkalla inbjudan",
      );
    } finally {
      setRevoking(false);
    }
  }

  async function handleConfirmRemove() {
    if (!memberToRemove) return;
    setRemoving(true);
    try {
      await removeTeamMember(memberToRemove.id);
      setMemberToRemove(null);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Kunde inte ta bort medlemmen",
      );
    } finally {
      setRemoving(false);
    }
  }

  async function handleConfirmTransfer() {
    if (!newOwner) return;
    setTransferring(true);
    try {
      await transferWorkspaceOwnership(newOwner.id);
      setNewOwner(null);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Kunde inte överlåta ägarskapet",
      );
    } finally {
      setTransferring(false);
    }
  }

  async function copyLink(url: string, key: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(key);
    } catch {
      setCopied(`${key}:error`);
    }
    setTimeout(() => setCopied(null), 2000);
  }

  function renderCopyButton(url: string, id: string, primary = false) {
    const state =
      copied === id ? "ok" : copied === `${id}:error` ? "error" : "idle";
    const Icon = state === "ok" ? Check : state === "error" ? X : Copy;
    return (
      <button
        type="button"
        onClick={() => copyLink(url, id)}
        className={`${primary ? buttonPrimary : buttonSecondary} ${buttonSm} shrink-0`}
      >
        <Icon className="h-3.5 w-3.5" />
        Kopiera länk
        <span aria-live="polite" className="sr-only">
          {state === "ok"
            ? "Kopierad"
            : state === "error"
              ? "Kopieringen misslyckades"
              : ""}
        </span>
      </button>
    );
  }

  return (
    <div className="space-y-6">
      {canManageTeam && (
        <section className={`${cardClass} ${cardPad} space-y-4`}>
          <SectionTitle>Bjud in</SectionTitle>
          <ErrorMessage message={error} />

          <form
            onSubmit={handleInvite}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <input
              id="invite-email"
              type="email"
              required
              aria-label="E-post"
              placeholder="kollega@foretag.se"
              disabled={loading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={`${inputClass} sm:flex-1`}
            />
            <button type="submit" disabled={loading} className={buttonPrimary}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Link2 className="h-4 w-4" />
              )}
              Skapa länk
            </button>
          </form>

          {generated?.added && (
            <p
              role="status"
              className="rounded-lg border border-pink-200 bg-pink-50 p-4 text-sm text-pink-900"
            >
              <span className="font-medium">{generated.email}</span> har redan
              ett konto och har lagts till i arbetsytan.
            </p>
          )}

          {generated?.url && (
            <div
              role="status"
              className="space-y-3 rounded-lg border border-pink-200 bg-pink-50 p-4"
            >
              <p className="text-sm text-pink-900">
                Skicka länken till{" "}
                <span className="font-medium">{generated.email}</span>:
              </p>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <code className="min-w-0 flex-1 truncate rounded-md bg-white px-3 py-2 font-mono text-xs">
                  {generated.url}
                </code>
                {renderCopyButton(generated.url, "new", true)}
              </div>
            </div>
          )}
        </section>
      )}

      {canManageTeam && pendingInvites.length > 0 && (
        <section className={`${cardClass} ${cardPad} space-y-2`}>
          <SectionTitle count={pendingInvites.length}>
            Väntande inbjudningar
          </SectionTitle>
          <ul className={userListClass}>
            {pendingInvites.map((inv) => (
              <UserRow
                key={inv.id}
                email={inv.email}
                icon={<Mail className="h-4 w-4" />}
                meta={`Går ut ${formatDate(inv.expiresAt)}`}
                actions={
                  <>
                    <button
                      type="button"
                      onClick={() => handleNewLink(inv)}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      Ny länk
                    </button>
                    <button
                      type="button"
                      onClick={() => setInviteToRevoke(inv)}
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Återkalla
                    </button>
                  </>
                }
              />
            ))}
          </ul>
        </section>
      )}

      <section className={`${cardClass} ${cardPad} space-y-2`}>
        <SectionTitle count={members.length}>Medlemmar</SectionTitle>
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
                      onClick={() => setNewOwner(m)}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <Crown className="h-3.5 w-3.5" />
                      Gör till ägare
                    </button>
                    <button
                      type="button"
                      onClick={() => setMemberToRemove(m)}
                      className={`${buttonDangerSoft} ${buttonSm}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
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
        isOpen={!!inviteToRevoke}
        title="Återkalla inbjudan?"
        description={
          inviteToRevoke
            ? `Länken till ${inviteToRevoke.email} slutar fungera och personen tas bort från arbetsytan.`
            : ""
        }
        confirmText="Återkalla"
        pending={revoking}
        onConfirm={handleConfirmRevoke}
        onClose={() => setInviteToRevoke(null)}
      />

      <ConfirmModal
        isOpen={!!memberToRemove}
        title="Ta bort medlem?"
        description={
          memberToRemove
            ? `${memberToRemove.email} förlorar åtkomsten till arbetsytan.`
            : ""
        }
        confirmText="Ta bort"
        pending={removing}
        onConfirm={handleConfirmRemove}
        onClose={() => setMemberToRemove(null)}
      />

      <ConfirmModal
        isOpen={!!newOwner}
        variant="primary"
        title="Överlåta ägarskapet?"
        description={
          !newOwner
            ? ""
            : youAreOwner
              ? `${newOwner.email} blir ägare och du blir medlem.`
              : `${newOwner.email} blir ägare${currentOwner ? ` och ${currentOwner.email} blir medlem` : ""}.`
        }
        confirmText="Gör till ägare"
        pending={transferring}
        onConfirm={handleConfirmTransfer}
        onClose={() => setNewOwner(null)}
      />
    </div>
  );
}
