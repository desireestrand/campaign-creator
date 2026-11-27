"use client";

import { useMemo, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import { ExternalLink, Shield, Trash2, UserCheck } from "lucide-react";
import type { MemberRole, Role, UserStatus } from "@prisma/client";
import ConfirmModal from "@/components/ui/ConfirmModal";
import CopyButton from "@/components/ui/CopyButton";
import DataTable, {
  cellClass,
  cellData,
  cellMeta,
  cellMuted,
  cellPrimary,
  rowClass,
} from "@/components/ui/DataTable";
import Drawer, { DetailRow, DrawerSection } from "@/components/ui/Drawer";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SearchInput from "@/components/ui/SearchInput";
import SegmentedControl from "@/components/ui/SegmentedControl";
import UserRow, { userListClass } from "@/components/ui/UserRow";
import { useSortedRows, type Column } from "@/components/ui/SortableTable";
import { deleteUserAccount } from "@/utils/campaignService";
import { goToWorkspace } from "@/utils/workspaceNav";
import { formatDate } from "@/utils/format";
import { ROOT_DOMAIN, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import {
  badgeDanger,
  badgeNeutral,
  badgeOwner,
  badgeSuccess,
  badgeWarn,
  buttonDangerSoft,
  buttonSecondary,
  buttonSm,
  cardClass,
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
  status: UserStatus;
  createdAt: string | Date;
  workspaces: UserWorkspace[];
}

type FilterKey =
  | "all"
  | "ACTIVE"
  | "INVITED"
  | "PENDING"
  | "orphaned"
  | "admins";

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Alla" },
  { key: "ACTIVE", label: "Aktiva" },
  { key: "INVITED", label: "Inbjudna" },
  { key: "PENDING", label: "Väntar" },
  { key: "orphaned", label: "Utan arbetsyta" },
  { key: "admins", label: "Superadmin" },
];

const MATCHES: Record<FilterKey, (u: AdminUser) => boolean> = {
  all: () => true,
  ACTIVE: (u) => u.status === "ACTIVE",
  INVITED: (u) => u.status === "INVITED",
  PENDING: (u) => u.status === "PENDING",
  orphaned: (u) => u.role !== "SUPER_ADMIN" && u.workspaces.length === 0,
  admins: (u) => u.role === "SUPER_ADMIN",
};

const STATUS_BADGE: Record<UserStatus, { label: string; className: string }> = {
  ACTIVE: { label: "Aktiv", className: badgeSuccess },
  INVITED: { label: "Inbjuden", className: badgeWarn },
  PENDING: { label: "Väntar", className: badgeNeutral },
  DELETED: { label: "Raderad", className: badgeDanger },
};

const ROLE_BADGE: Record<MemberRole, { label: string; className: string }> = {
  OWNER: { label: "Ägare", className: badgeOwner },
  MEMBER: { label: "Medlem", className: badgeNeutral },
};

const COLUMNS: Column<AdminUser>[] = [
  {
    label: "E-post",
    sort: (u) => u.email.toLowerCase(),
    firstDir: "asc",
    className: "w-[32%]",
  },
  {
    label: "Status",
    sort: (u) => u.status,
    firstDir: "asc",
    className: "w-[14%]",
  },
  {
    label: "Arbetsytor",
    sort: (u) => u.workspaces.length,
    firstDir: "desc",
    className: "w-[14%]",
  },
  {
    label: "Skapad",
    sort: (u) => new Date(u.createdAt).getTime(),
    firstDir: "desc",
    className: "w-[16%]",
  },
  {
    label: "Åtgärder",
    alignRight: true,
    srOnly: true,
    className: "w-[24%]",
  },
];

function StatusBadge({ status }: { status: UserStatus }) {
  const badge = STATUS_BADGE[status] ?? STATUS_BADGE.ACTIVE;
  return <span className={badge.className}>{badge.label}</span>;
}

export default function UserTable({
  users,
  currentUserId,
}: {
  users: AdminUser[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [targetUser, setTargetUser] = useState<AdminUser | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [deleteError, setDeleteError] = useState("");

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId],
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter(
      (u) =>
        MATCHES[filter](u) &&
        (!q ||
          u.email.toLowerCase().includes(q) ||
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
    setError("");
    const tab = window.open("about:blank", "_blank");
    const failure = await goToWorkspace({ slug, target: tab });
    if (failure) setError(failure);
  }

  async function handleConfirmDelete() {
    if (!targetUser) return;
    setDeleting(true);
    setDeleteError("");
    try {
      await deleteUserAccount(targetUser.id);
      if (selectedUserId === targetUser.id) setSelectedUserId(null);
      setTargetUser(null);
      router.refresh();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : "Kunde inte radera kontot",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Sök e-post eller arbetsyta…"
        />
        <SegmentedControl
          label="Filtrera användare"
          value={filter}
          onChange={setFilter}
          className="self-start"
          options={FILTERS.map((f) => ({
            value: f.key,
            label: f.label,
            count: users.filter(MATCHES[f.key]).length,
          }))}
        />
      </div>

      <ErrorMessage message={error} />

      <DataTable
        columns={COLUMNS}
        sort={sort}
        onSort={toggleSort}
        fixed
        emptyText={
          visible.length > 0
            ? null
            : users.length === 0
              ? "Inga användare än."
              : "Inga användare matchar filtret."
        }
      >
        {visible.map((u) => {
          const isAdmin = u.role === "SUPER_ADMIN";
          return (
            <tr
              key={u.id}
              onClick={() => setSelectedUserId(u.id)}
              className={`${rowClass} cursor-pointer ${
                u.id === selectedUserId ? "bg-pink-50/50" : ""
              }`}
            >
              <td className={cellClass}>
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="truncate font-semibold text-gray-900"
                    title={u.email}
                  >
                    {u.email}
                  </span>
                  {isAdmin && <span className={badgeNeutral}>Superadmin</span>}
                  {u.id === currentUserId && (
                    <span className={badgeNeutral}>Du</span>
                  )}
                </div>
              </td>
              <td className={cellClass}>
                <StatusBadge status={u.status} />
              </td>
              <td className={u.workspaces.length === 0 ? cellMeta : cellData}>
                {u.workspaces.length === 0 && isAdmin
                  ? "—"
                  : u.workspaces.length}
              </td>
              <td className={cellMeta}>{formatDate(u.createdAt)}</td>
              <td
                className={`${cellClass} text-right`}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setSelectedUserId(u.id)}
                  className={`${buttonSecondary} ${buttonSm}`}
                >
                  Detaljer
                </button>
              </td>
            </tr>
          );
        })}
      </DataTable>

      {selectedUser && (
        <Drawer
          title={selectedUser.email}
          badges={
            selectedUser.id === currentUserId && (
              <span className={badgeNeutral}>Du</span>
            )
          }
          onClose={() => setSelectedUserId(null)}
          footer={
            selectedUser.id !== currentUserId && (
              <button
                type="button"
                onClick={() => setTargetUser(selectedUser)}
                className={`${buttonDangerSoft} ${buttonSm}`}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                Radera konto
              </button>
            )
          }
        >
          <div className={`${cardClass} divide-y divide-gray-200`}>
            <DetailRow label="Status">
              <StatusBadge status={selectedUser.status} />
            </DetailRow>
            <DetailRow label="Kontotyp">
              {selectedUser.role === "SUPER_ADMIN" ? (
                <>
                  <Shield className="h-3.5 w-3.5 text-pink-600" aria-hidden />
                  Superadmin
                </>
              ) : (
                <>
                  <UserCheck
                    className="h-3.5 w-3.5 text-gray-400"
                    aria-hidden
                  />
                  Användare
                </>
              )}
            </DetailRow>
            <DetailRow label="ID">
              <code className="truncate font-mono">{selectedUser.id}</code>
              <CopyButton text={selectedUser.id} />
            </DetailRow>
            <DetailRow label="Skapad">
              <span className="tabular-nums">
                {formatDate(selectedUser.createdAt)}
              </span>
            </DetailRow>
          </div>

          <DrawerSection
            title="Arbetsytor"
            count={selectedUser.workspaces.length}
          >
            {selectedUser.workspaces.length === 0 ? (
              <div
                className={`${cardClass} px-4 py-8 text-center ${mutedText}`}
              >
                {selectedUser.role === "SUPER_ADMIN"
                  ? "Global åtkomst."
                  : "Inte kopplad till någon arbetsyta."}
              </div>
            ) : (
              <ul className={`${cardClass} overflow-hidden ${userListClass}`}>
                {selectedUser.workspaces.map((w) => {
                  const roleBadge = ROLE_BADGE[w.role];
                  return (
                    <UserRow
                      key={w.tenantId}
                      email={w.name}
                      className="px-4"
                      badges={
                        <span className={roleBadge.className}>
                          {roleBadge.label}
                        </span>
                      }
                      detail={
                        <span className="font-mono">
                          {w.slug}.{ROOT_DOMAIN}
                        </span>
                      }
                      meta={`Gick med ${formatDate(w.joinedAt)}`}
                      actions={
                        <a
                          href={tenantUrl(w.slug, CAMPAIGNS_PATH)}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => handleOpenWorkspace(e, w.slug)}
                          className={`${buttonSecondary} ${buttonSm}`}
                        >
                          Öppna
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      }
                    />
                  );
                })}
              </ul>
            )}
          </DrawerSection>
        </Drawer>
      )}

      <ConfirmModal
        isOpen={!!targetUser}
        title="Radera kontot?"
        description={targetUser ? `${targetUser.email} raderas permanent.` : ""}
        confirmText="Radera"
        pending={deleting}
        onConfirm={handleConfirmDelete}
        onClose={() => {
          setTargetUser(null);
          setDeleteError("");
        }}
      >
        <ErrorMessage message={deleteError} />
      </ConfirmModal>
    </div>
  );
}
