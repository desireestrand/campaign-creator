"use client";

import { Fragment, useMemo, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Trash2, UserMinus } from "lucide-react";
import type { MemberRole, Role } from "@prisma/client";
import ConfirmModal from "@/components/ui/ConfirmModal";
import SearchInput from "@/components/ui/SearchInput";
import {
  SortableTableHead,
  useSortedRows,
  type Column,
} from "@/components/ui/SortableTable";
import UserRow, { formatDate, userListClass } from "@/components/ui/UserRow";
import { deleteUserAccount, removeTenantUser } from "@/utils/campaignService";
import { goToWorkspace } from "@/utils/workspaceNav";
import { ROOT_DOMAIN, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import {
  badgeDark,
  badgeNeutral,
  badgeOwner,
  badgeWarn,
  buttonDangerSoft,
  buttonSecondary,
  buttonSm,
  cardClass,
  linkClass,
  mutedText,
} from "@/utils/styles";

interface UserWorkspace {
  tenantId: string;
  name: string;
  slug: string;
  role: MemberRole;
  joinedAt: string | Date;
}

export interface AdminUser {
  id: string;
  email: string;
  role: Role;
  createdAt: string | Date;
  workspaces: UserWorkspace[];
}

type Target =
  | { action: "delete"; user: AdminUser }
  | { action: "remove"; user: AdminUser; workspace: UserWorkspace };

type FilterKey = "all" | "orphaned" | "admins";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Alla" },
  { key: "orphaned", label: "Utan arbetsyta" },
  { key: "admins", label: "Superadmin" },
];

const MATCHES: Record<FilterKey, (u: AdminUser) => boolean> = {
  all: () => true,
  orphaned: (u) => u.role !== "SUPER_ADMIN" && u.workspaces.length === 0,
  admins: (u) => u.role === "SUPER_ADMIN",
};

const COLUMNS: Column<AdminUser>[] = [
  { label: "E-post", sort: (u) => u.email, firstDir: "asc" },
  {
    label: "Arbetsytor",
    sort: (u) => u.workspaces.length,
    firstDir: "desc",
  },
  {
    label: "Skapad",
    sort: (u) => new Date(u.createdAt).getTime(),
    firstDir: "desc",
  },
  { label: "Åtgärder", alignRight: true, srOnly: true },
];

export default function UserTable({
  users,
  currentUserId,
}: {
  users: AdminUser[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [target, setTarget] = useState<Target | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        MATCHES[filter](u) &&
        (!q ||
          u.email.includes(q) ||
          u.workspaces.some(
            (w) => w.name.toLowerCase().includes(q) || w.slug.includes(q),
          )),
    );
  }, [users, query, filter]);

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

  async function handleConfirm() {
    if (!target) return;
    setDeleting(true);
    try {
      if (target.action === "remove") {
        await removeTenantUser(target.workspace.tenantId, target.user.id);
      } else {
        await deleteUserAccount(target.user.id);
      }
      setTarget(null);
      router.refresh();
    } catch (err) {
      alert(
        err instanceof Error
          ? err.message
          : target.action === "remove"
            ? "Kunde inte ta bort användaren"
            : "Kunde inte radera kontot",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchInput
          label="Sök på e-post eller arbetsyta"
          value={query}
          onChange={setQuery}
          className="sm:w-80"
        />
        <div
          role="group"
          aria-label="Filtrera användare"
          className="inline-flex self-start rounded-lg border bg-white p-1"
        >
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              aria-pressed={filter === f.key}
              className={`rounded-md px-3 py-1.5 text-sm transition ${
                filter === f.key
                  ? "bg-pink-50 font-medium text-pink-700"
                  : "text-gray-600 hover:text-black"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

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
                    {users.length === 0
                      ? "Inga användare än."
                      : "Inga användare matchar."}
                  </td>
                </tr>
              )}
              {visible.map((u) => {
                const isAdmin = u.role === "SUPER_ADMIN";
                const isSelf = u.id === currentUserId;
                const names = u.workspaces.map((w) => w.name).join(", ");
                const expanded = expandedId === u.id;
                const panelId = `user-workspaces-${u.id}`;
                return (
                  <Fragment key={u.id}>
                    <tr
                      className={`h-16 ${
                        expanded ? "border-b-0 bg-gray-50" : "hover:bg-gray-50"
                      }`}
                    >
                      <td className="max-w-[20rem] px-5 py-4">
                        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                          <span
                            className="truncate font-medium"
                            title={u.email}
                          >
                            {u.email}
                          </span>
                          {isAdmin && (
                            <span className={badgeDark}>Superadmin</span>
                          )}
                          {isSelf && <span className={badgeNeutral}>Du</span>}
                        </div>
                      </td>
                      <td className="max-w-[16rem] px-5 py-4">
                        {u.workspaces.length === 0 ? (
                          isAdmin ? (
                            <span className={mutedText}>—</span>
                          ) : (
                            <span className={badgeWarn}>Utan arbetsyta</span>
                          )
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedId(expanded ? null : u.id)
                            }
                            aria-expanded={expanded}
                            aria-controls={panelId}
                            title={names}
                            className={`-mx-2 -my-1 flex max-w-[calc(100%+1rem)] items-center gap-2 rounded-md px-2 py-1 text-left hover:bg-gray-100 hover:text-black ${mutedText}`}
                          >
                            <ChevronDown
                              className={`h-4 w-4 shrink-0 transition-transform ${
                                expanded ? "rotate-180" : ""
                              }`}
                              aria-hidden
                            />
                            <span className="truncate">
                              {u.workspaces.length} · {names}
                            </span>
                          </button>
                        )}
                      </td>
                      <td
                        className={`whitespace-nowrap px-5 py-4 ${mutedText}`}
                      >
                        {new Date(u.createdAt).toLocaleDateString("sv-SE")}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-right">
                        {isSelf ? (
                          <span
                            aria-hidden
                            className={`${buttonDangerSoft} ${buttonSm} invisible`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Radera konto
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setTarget({ action: "delete", user: u })
                            }
                            className={`${buttonDangerSoft} ${buttonSm}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Radera konto
                          </button>
                        )}
                      </td>
                    </tr>
                    {expanded && (
                      <tr id={panelId} className="bg-gray-50">
                        <td colSpan={COLUMNS.length} className="px-5 pb-5 pt-0">
                          <ul
                            className={`${userListClass} rounded-lg border bg-white`}
                          >
                            {u.workspaces.map((w) => (
                              <UserRow
                                key={w.tenantId}
                                className="px-4"
                                email={w.name}
                                badges={
                                  w.role === "OWNER" && (
                                    <span className={badgeOwner}>Ägare</span>
                                  )
                                }
                                meta={
                                  <>
                                    <a
                                      href={tenantUrl(w.slug, CAMPAIGNS_PATH)}
                                      target="_blank"
                                      rel="noreferrer"
                                      onClick={(e) =>
                                        handleOpenWorkspace(e, w.slug)
                                      }
                                      className={`font-mono ${linkClass}`}
                                    >
                                      {w.slug}.{ROOT_DOMAIN} ↗
                                    </a>
                                    <span aria-hidden className="text-gray-300">
                                      ·
                                    </span>
                                    <span>
                                      Gick med {formatDate(w.joinedAt)}
                                    </span>
                                  </>
                                }
                                actions={
                                  w.role === "MEMBER" && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setTarget({
                                          action: "remove",
                                          user: u,
                                          workspace: w,
                                        })
                                      }
                                      className={`${buttonSecondary} ${buttonSm}`}
                                    >
                                      <UserMinus className="h-3.5 w-3.5" />
                                      Ta bort från arbetsyta
                                    </button>
                                  )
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
        isOpen={!!target}
        title={
          target?.action === "remove"
            ? `Ta bort från ${target.workspace.name}?`
            : "Radera kontot?"
        }
        description={
          !target
            ? ""
            : target.action === "remove"
              ? `${target.user.email} förlorar åtkomsten till ${target.workspace.name}. Kontot finns kvar.`
              : target.user.role === "SUPER_ADMIN"
                ? `${target.user.email} är superadmin och förlorar all åtkomst. Kontot raderas permanent.`
                : target.user.workspaces.length === 0
                ? `${target.user.email} raderas permanent.`
                : `${target.user.email} raderas permanent och tas bort från ${target.user.workspaces.map((w) => w.name).join(", ")}.`
        }
        confirmText={target?.action === "remove" ? "Ta bort" : "Radera konto"}
        pending={deleting}
        onConfirm={handleConfirm}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
