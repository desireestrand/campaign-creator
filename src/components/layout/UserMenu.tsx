"use client";

import { useEffect, useId, useRef, useState } from "react";
import { signOut } from "next-auth/react";
import {
  ArrowLeftRight,
  ChevronDown,
  Loader2,
  LogOut,
  ShieldCheck,
  UserX,
} from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import ErrorMessage from "@/components/ui/ErrorMessage";
import PasswordInput from "@/components/ui/PasswordInput";
import { deleteMyAccount } from "@/utils/campaignService";
import { ROOT_DOMAIN, rootUrl } from "@/lib/domain";
import Field from "@/components/ui/Field";
import { mutedText } from "@/utils/styles";

/** NextAuth sign-out, then clear any leftover session/workspace cookies. */
async function signOutCompletely() {
  await signOut({ redirect: false });
  await fetch("/api/session", { method: "DELETE" }).catch(() => {});
}

const ITEM =
  "flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition disabled:opacity-60";

export default function UserMenu({
  email,
  canSwitchWorkspace = false,
  canDeleteAccount = false,
  adminHref,
}: {
  email?: string | null;
  canSwitchWorkspace?: boolean;
  canDeleteAccount?: boolean;
  adminHref?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [password, setPassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent | KeyboardEvent) => {
      if (
        e.type === "keydown"
          ? (e as KeyboardEvent).key === "Escape"
          : !root.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  async function handleDeleteAccount() {
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteMyAccount(password);
      await signOutCompletely();
      window.location.href = `${window.location.protocol}//${ROOT_DOMAIN}/`;
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Kunde inte radera kontot",
      );
      setDeleting(false);
    }
  }

  async function handleSignOut() {
    setPending(true);
    await signOutCompletely();
    window.location.href = `${window.location.protocol}//${ROOT_DOMAIN}/`;
  }

  const initial = email?.trim()[0] ?? "?";

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title={email ?? undefined}
        className="flex h-9 items-center gap-2 rounded-lg border border-gray-200 bg-white pr-2.5 pl-1.5 text-sm font-medium text-gray-700 transition hover:border-gray-300 hover:bg-gray-50"
      >
        <span
          aria-hidden
          className="flex h-6 w-6 items-center justify-center rounded-md border border-pink-100 bg-pink-50 text-xs font-semibold uppercase text-pink-700"
        >
          {initial}
        </span>
        <span className="hidden max-w-44 truncate lg:inline">{email}</span>
        <span className="sr-only">Kontomeny</span>
        <ChevronDown
          className={`h-4 w-4 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>

      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 top-full z-30 mt-2 w-64 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg"
        >
          <div className="border-b border-gray-100 px-3 py-2">
            <div className={`text-xs ${mutedText}`}>Inloggad som</div>
            <div className="truncate text-sm font-medium text-gray-900">
              {email}
            </div>
          </div>
          <div className="space-y-0.5 pt-1.5">
            {canSwitchWorkspace && (
              <a
                role="menuitem"
                href={rootUrl("/workspaces")}
                className={`${ITEM} text-gray-700 hover:bg-gray-100 hover:text-gray-900`}
              >
                <ArrowLeftRight className="h-4 w-4 text-gray-400" aria-hidden />
                Byt arbetsyta
              </a>
            )}
            {adminHref && (
              <a
                role="menuitem"
                href={adminHref}
                className={`${ITEM} text-gray-700 hover:bg-gray-100 hover:text-gray-900`}
              >
                <ShieldCheck className="h-4 w-4 text-gray-400" aria-hidden />
                Adminpanel
              </a>
            )}
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              disabled={pending}
              className={`${ITEM} text-red-700 hover:bg-red-50`}
            >
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden />
              )}
              Logga ut
            </button>
          </div>
          {canDeleteAccount && (
            <div className="mt-1.5 border-t border-gray-100 pt-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  setConfirmDelete(true);
                }}
                className={`${ITEM} text-red-700 hover:bg-red-50`}
              >
                <UserX className="h-4 w-4" aria-hidden />
                Radera mitt konto
              </button>
            </div>
          )}
        </div>
      )}

      <ConfirmModal
        isOpen={confirmDelete}
        title="Radera ditt konto?"
        description="Kontot raderas permanent. Arbetsytor där du är ensam medlem raderas också."
        confirmText="Radera mitt konto"
        pending={deleting}
        confirmDisabled={!password}
        onConfirm={handleDeleteAccount}
        onClose={() => {
          setConfirmDelete(false);
          setPassword("");
          setDeleteError("");
        }}
      >
        <div className="space-y-3">
          <ErrorMessage message={deleteError} />
          <Field label="Ditt lösenord" htmlFor={`${menuId}-password`}>
            <PasswordInput
              id={`${menuId}-password`}
              autoComplete="current-password"
              autoFocus
              disabled={deleting}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && password) handleDeleteAccount();
              }}
            />
          </Field>
        </div>
      </ConfirmModal>
    </div>
  );
}
