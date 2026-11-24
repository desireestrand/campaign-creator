"use client";

import { Fragment, useMemo, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  Pencil,
  Trash2,
  UserMinus,
  X,
} from "lucide-react";
import type { MemberRole, SlugStatus } from "@prisma/client";
import ConfirmModal from "@/components/ui/ConfirmModal";
import SearchInput from "@/components/ui/SearchInput";
import {
  SortableTableHead,
  useSortedRows,
  type Column,
} from "@/components/ui/SortableTable";
import {
  deleteTenant,
  deleteUserAccount,
  removeTenantUser,
} from "@/utils/campaignService";
import { goToWorkspace } from "@/utils/workspaceNav";
import { updateTenantSlug } from "@/utils/adminService";
import type { TenantSlugAction } from "@/validators/adminValidator";
import { ROOT_DOMAIN, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import UserRow, { formatDate, userListClass } from "@/components/ui/UserRow";
import {
  badgeOwner,
  badgeNeutral,
  badgeWarn,
  buttonDangerSoft,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  cardClass,
  inputClass,
  labelClass,
  linkClass,
  mutedText,
} from "@/utils/styles";

interface TenantMember {
  id: string;
  email: string;
  role: MemberRole;
  createdAt: string | Date;
}

export interface AdminTenant {
  id: string;
  name: string;
  slug: string;
  requestedSlug: string | null;
  slugStatus: SlugStatus;
  createdAt: string | Date;
  users: TenantMember[];
  _count: { campaigns: number };
}

type UserTarget = TenantMember & {
  action: "remove" | "delete";
  tenantId?: string;
};

const COLUMNS: Column<AdminTenant>[] = [
  { label: "Organisation", sort: (t) => t.name.toLowerCase(), firstDir: "asc" },
  { label: "Subdomän" },
  { label: "Användare", sort: (t) => t.users.length, firstDir: "desc" },
  {
    label: "Kampanjer",
    alignRight: true,
    sort: (t) => t._count.campaigns,
    firstDir: "desc",
  },
  {
    label: "Skapad",
    sort: (t) => new Date(t.createdAt).getTime(),
    firstDir: "desc",
  },
  { label: "Åtgärder", alignRight: true, srOnly: true },
];

export default function TenantTable({ tenants }: { tenants: AdminTenant[] }) {
  const router = useRouter();
  const [targetTenant, setTargetTenant] = useState<AdminTenant | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [targetUser, setTargetUser] = useState<UserTarget | null>(null);
  const [removingUser, setRemovingUser] = useState(false);
  const [query, setQuery] = useState("");
  const [slugBusy, setSlugBusy] = useState<string | null>(null);
  const [slugError, setSlugError] = useState("");
  const [assignTarget, setAssignTarget] = useState<AdminTenant | null>(null);
  const [assignSlug, setAssignSlug] = useState("");

  async function changeSlug(tenant: AdminTenant, action: TenantSlugAction) {
    setSlugBusy(tenant.id);
    setSlugError("");
    try {
      await updateTenantSlug(tenant.id, action);
      setAssignTarget(null);
      router.refresh();
    } catch (err) {
      setSlugError(
        err instanceof Error ? err.message : "Kunde inte ändra adressen",
      );
    } finally {
      setSlugBusy(null);
    }
  }

  function openAssign(tenant: AdminTenant) {
    setSlugError("");
    setAssignSlug(tenant.requestedSlug ?? tenant.slug);
    setAssignTarget(tenant);
  }

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q
      ? tenants.filter(
          (t) =>
            t.name.toLowerCase().includes(q) ||
            t.slug.includes(q) ||
            t.users.some((u) => u.email.includes(q)),
        )
      : tenants;
  }, [tenants, query]);

  const {
    sorted: visible,
    sort,
    toggleSort,
  } = useSortedRows(matches, COLUMNS, { label: "Skapad", dir: "desc" });

  async function handleOpenWorkspace(
    e: MouseEvent<HTMLAnchorElement>,
    slug: string,
  ) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setWorkspaceError("");
    const tab = window.open("about:blank", "_blank");
    const failure = await goToWorkspace({ slug, target: tab });
    if (failure) setWorkspaceError(failure);
  }

  async function handleConfirmDelete() {
    if (!targetTenant) return;
    setDeleting(true);
    try {
      await deleteTenant(targetTenant.id);
      setTargetTenant(null);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Kunde inte radera arbetsytan",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmRemoveUser() {
    if (!targetUser) return;
    setRemovingUser(true);
    try {
      if (targetUser.action === "delete") {
        await deleteUserAccount(targetUser.id);
      } else if (targetUser.tenantId) {
        await removeTenantUser(targetUser.tenantId, targetUser.id);
      }
      setTargetUser(null);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error ? err.message : "Kunde inte ta bort användaren",
      );
    } finally {
      setRemovingUser(false);
    }
  }

  return (
    <>
      <SearchInput
        label="Sök på namn, adress eller medlem"
        value={query}
        onChange={setQuery}
        className="sm:w-96"
      />

      {slugError && !assignTarget && (
        <p role="alert" className="text-sm text-red-600">
          {slugError}
        </p>
      )}

      {workspaceError && (
        <p role="alert" className="text-sm text-red-600">
          {workspaceError}
        </p>
      )}

      <div className={`${cardClass} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left text-sm">
            <SortableTableHead
              columns={COLUMNS}
              sort={sort}
              onSort={toggleSort}
            />
            <tbody className="divide-y">
              {visible.length === 0 && (
                <tr>
                  <td
                    colSpan={COLUMNS.length}
                    className={`px-5 py-14 text-center ${mutedText}`}
                  >
                    {tenants.length === 0
                      ? "Inga arbetsytor än."
                      : "Inga arbetsytor matchar."}
                  </td>
                </tr>
              )}
              {visible.map((t) => {
                const emails = t.users.map((u) => u.email).join(", ");
                const expanded = expandedId === t.id;
                const usersPanelId = `tenant-users-${t.id}`;

                return (
                  <Fragment key={t.id}>
                    <tr
                      className={
                        expanded ? "border-b-0 bg-gray-50" : "hover:bg-gray-50"
                      }
                    >
                      <td className="px-5 py-4 font-medium">{t.name}</td>
                      <td className="space-y-2 px-5 py-4 text-xs">
                        <div className="flex items-center gap-2">
                          <a
                            href={tenantUrl(t.slug, CAMPAIGNS_PATH)}
                            target="_blank"
                            rel="noreferrer"
                            onClick={(e) => handleOpenWorkspace(e, t.slug)}
                            className={`font-mono ${linkClass}`}
                          >
                            {t.slug}.{ROOT_DOMAIN} ↗
                          </a>
                          <button
                            type="button"
                            onClick={() => openAssign(t)}
                            title="Ändra adress"
                            aria-label={`Ändra adress för ${t.name}`}
                            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {t.slugStatus === "PENDING" && t.requestedSlug && (
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={badgeWarn}>
                              Begärt: <span className="font-mono">{t.requestedSlug}</span>
                            </span>
                            <button
                              type="button"
                              disabled={slugBusy === t.id}
                              onClick={() => changeSlug(t, { action: "approve" })}
                              className={`${buttonPrimary} ${buttonSm}`}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Godkänn
                            </button>
                            <button
                              type="button"
                              disabled={slugBusy === t.id}
                              onClick={() => changeSlug(t, { action: "decline" })}
                              className={`${buttonSecondary} ${buttonSm}`}
                            >
                              <X className="h-3.5 w-3.5" />
                              Avslå
                            </button>
                          </div>
                        )}
                        {t.slugStatus === "DECLINED" && t.requestedSlug && (
                          <span className={badgeNeutral}>
                            Avslaget: <span className="font-mono">{t.requestedSlug}</span>
                          </span>
                        )}
                      </td>
                      <td className="max-w-[16rem] px-5 py-4">
                        <button
                          type="button"
                          onClick={() => setExpandedId(expanded ? null : t.id)}
                          aria-expanded={expanded}
                          aria-controls={usersPanelId}
                          title={emails}
                          className={`-mx-2 -my-1 flex max-w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-gray-100 hover:text-black ${mutedText}`}
                        >
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 transition-transform ${
                              expanded ? "rotate-180" : ""
                            }`}
                            aria-hidden
                          />
                          <span className="truncate">
                            {t.users.length} · {emails}
                          </span>
                        </button>
                      </td>
                      <td className="px-5 py-4 text-right tabular-nums">
                        {t._count.campaigns}
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-4 ${mutedText}`}
                      >
                        {new Date(t.createdAt).toLocaleDateString("sv-SE")}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => setTargetTenant(t)}
                          className={`${buttonDangerSoft} ${buttonSm}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Radera
                        </button>
                      </td>
                    </tr>
                    {expanded && (
                      <tr id={usersPanelId} className="bg-gray-50">
                        <td colSpan={COLUMNS.length} className="px-5 pb-5 pt-0">
                          <ul
                            className={`${userListClass} rounded-lg border bg-white`}
                          >
                            {t.users.length === 0 && (
                              <li
                                className={`px-4 py-6 text-center ${mutedText}`}
                              >
                                Inga medlemmar.
                              </li>
                            )}
                            {t.users.map((u) => (
                              <UserRow
                                key={u.id}
                                className="px-4"
                                email={u.email}
                                badges={
                                  u.role === "OWNER" && (
                                    <span className={badgeOwner}>Ägare</span>
                                  )
                                }
                                meta={`Gick med ${formatDate(u.createdAt)}`}
                                actions={
                                  <>
                                    {u.role === "MEMBER" && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setTargetUser({
                                            ...u,
                                            tenantId: t.id,
                                            action: "remove",
                                          })
                                        }
                                        className={`${buttonSecondary} ${buttonSm}`}
                                      >
                                        <UserMinus className="h-3.5 w-3.5" />
                                        Ta bort från arbetsyta
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setTargetUser({
                                          ...u,
                                          action: "delete",
                                        })
                                      }
                                      className={`${buttonDangerSoft} ${buttonSm}`}
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                      Radera konto
                                    </button>
                                  </>
                                }
                              />
                            ))}
                          </ul>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        isOpen={!!assignTarget}
        variant="primary"
        title={assignTarget ? `Adress för ${assignTarget.name}` : ""}
        description="Arbetsytan flyttas direkt till den nya adressen. Gamla länkar slutar fungera."
        confirmText="Spara adress"
        pending={!!assignTarget && slugBusy === assignTarget.id}
        confirmDisabled={!assignSlug.trim()}
        onConfirm={() =>
          assignTarget &&
          changeSlug(assignTarget, { action: "assign", slug: assignSlug })
        }
        onClose={() => setAssignTarget(null)}
      >
        <div className="space-y-2">
          <label htmlFor="assign-slug" className={labelClass}>
            Subdomän
          </label>
          <div className="flex items-center gap-2">
            <input
              id="assign-slug"
              type="text"
              autoFocus
              spellCheck={false}
              value={assignSlug}
              onChange={(e) => setAssignSlug(e.target.value.toLowerCase())}
              className={`${inputClass} font-mono`}
            />
            <span className={`shrink-0 font-mono text-sm ${mutedText}`}>
              .{ROOT_DOMAIN}
            </span>
          </div>
          {slugError && (
            <p role="alert" className="text-sm text-red-600">
              {slugError}
            </p>
          )}
        </div>
      </ConfirmModal>

      <ConfirmModal
        isOpen={!!targetTenant}
        title={targetTenant ? `Radera ${targetTenant.name}?` : ""}
        description="Arbetsytan och dess kampanjer raderas permanent. Medlemmarnas konton finns kvar."
        confirmText="Radera"
        pending={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setTargetTenant(null)}
      />

      <ConfirmModal
        isOpen={!!targetUser}
        title={
          targetUser?.action === "delete"
            ? "Radera kontot?"
            : "Ta bort från arbetsytan?"
        }
        description={
          !targetUser
            ? ""
            : targetUser.action === "delete"
              ? `${targetUser.email} raderas permanent från alla arbetsytor.`
              : `${targetUser.email} förlorar åtkomsten till arbetsytan. Kontot finns kvar.`
        }
        confirmText={
          targetUser?.action === "delete" ? "Radera konto" : "Ta bort"
        }
        pending={removingUser}
        onConfirm={handleConfirmRemoveUser}
        onClose={() => setTargetUser(null)}
      />
    </>
  );
}
