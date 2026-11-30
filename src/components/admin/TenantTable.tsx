"use client";

import { useMemo, useState, type MouseEvent } from "react";
import { useRouter } from "next/navigation";
import {
  Crown,
  ExternalLink,
  KeyRound,
  Sparkles,
  Trash2,
  UserMinus,
} from "lucide-react";
import type { MemberRole, SlugStatus } from "@prisma/client";
import ConfirmModal from "@/components/ui/ConfirmModal";
import CopyButton from "@/components/ui/CopyButton";
import DataTable, {
  cellActions,
  cellData,
  cellMeta,
  cellMuted,
  cellPrimary,
  rowClassFor,
} from "@/components/ui/DataTable";
import Drawer, { DetailRow, DrawerSection } from "@/components/ui/Drawer";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SearchInput from "@/components/ui/SearchInput";
import SegmentedControl from "@/components/ui/SegmentedControl";
import TruncatedText from "@/components/ui/TruncatedText";
import UserRow, { userListClass } from "@/components/ui/UserRow";
import { useSortedRows, type Column } from "@/components/ui/SortableTable";
import {
  deleteTenant,
  deleteUserAccount,
  removeTenantUser,
} from "@/utils/campaignService";
import { goToWorkspace } from "@/utils/workspaceNav";
import { ROOT_DOMAIN, tenantUrl } from "@/lib/domain";
import { CAMPAIGNS_PATH } from "@/lib/navigation";
import { parseErrorResponse } from "@/utils/error";
import { formatDate } from "@/utils/format";
import {
  badgeNeutral,
  badgeOwner,
  buttonDangerSoft,
  buttonSecondary,
  buttonSm,
  cardClass,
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
  hasCustomAiKey?: boolean;
  aiModel?: string | null;
}

type UserTarget = TenantMember & {
  action: "remove" | "delete" | "makeOwner";
  tenantId?: string;
};

type SegmentFilter = "ALL" | "ACTIVE" | "EMPTY" | "BYOK";

const SEGMENT_FILTERS: {
  key: SegmentFilter;
  label: string;
  match: (t: AdminTenant) => boolean;
}[] = [
  { key: "ALL", label: "Alla", match: () => true },
  {
    key: "ACTIVE",
    label: "Har kampanjer",
    match: (t) => t._count.campaigns > 0,
  },
  {
    key: "EMPTY",
    label: "Utan kampanjer",
    match: (t) => t._count.campaigns === 0,
  },
  {
    key: "BYOK",
    label: "Egen AI-nyckel",
    match: (t) => Boolean(t.hasCustomAiKey),
  },
];

const ROLE_BADGE: Record<MemberRole, { label: string; className: string }> = {
  OWNER: { label: "Ägare", className: badgeOwner },
  MEMBER: { label: "Medlem", className: badgeNeutral },
};

function getOwnerEmail(t: AdminTenant): string {
  return (
    t.users.find((u) => u.role === "OWNER")?.email ?? t.users[0]?.email ?? ""
  );
}

const COLUMNS: Column<AdminTenant>[] = [
  { label: "Organisation", sort: (t) => t.name.toLowerCase(), firstDir: "asc" },
  { label: "Subdomän", sort: (t) => t.slug, firstDir: "asc" },
  {
    label: "Ägare",
    sort: (t) => getOwnerEmail(t).toLowerCase(),
    firstDir: "asc",
  },
  {
    label: "Medlemmar",
    alignRight: true,
    sort: (t) => t.users.length,
    firstDir: "desc",
  },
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
  { label: "Åtgärder", alignRight: true, srOnly: true, pinned: true },
];

export default function TenantTable({ tenants }: { tenants: AdminTenant[] }) {
  const router = useRouter();
  const [selectedTenantId, setSelectedTenantId] = useState<string | null>(null);
  const [targetTenant, setTargetTenant] = useState<AdminTenant | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [modalError, setModalError] = useState("");
  const [targetUser, setTargetUser] = useState<UserTarget | null>(null);
  const [userActionBusy, setUserActionBusy] = useState(false);
  const [query, setQuery] = useState("");
  const [segmentFilter, setSegmentFilter] = useState<SegmentFilter>("ALL");

  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === selectedTenantId) ?? null,
    [tenants, selectedTenantId],
  );

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match =
      SEGMENT_FILTERS.find((s) => s.key === segmentFilter)?.match ??
      (() => true);
    return tenants.filter((t) => {
      if (!match(t)) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.includes(q) ||
        (t.slugStatus !== "APPROVED" &&
          (t.requestedSlug?.includes(q) ?? false)) ||
        t.users.some((u) => u.email.toLowerCase().includes(q))
      );
    });
  }, [tenants, segmentFilter, query]);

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
    if (!targetTenant) return;
    setDeleting(true);
    setModalError("");
    try {
      await deleteTenant(targetTenant.id);
      if (selectedTenantId === targetTenant.id) setSelectedTenantId(null);
      setTargetTenant(null);
      router.refresh();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Kunde inte radera arbetsytan",
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmUserAction() {
    if (!targetUser) return;
    setUserActionBusy(true);
    setModalError("");
    try {
      if (targetUser.action === "delete") {
        await deleteUserAccount(targetUser.id);
      } else if (targetUser.action === "remove" && targetUser.tenantId) {
        await removeTenantUser(targetUser.tenantId, targetUser.id);
      } else if (targetUser.action === "makeOwner" && targetUser.tenantId) {
        const res = await fetch(
          `/api/admin/tenants/${targetUser.tenantId}/users/${targetUser.id}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role: "OWNER" }),
          },
        );
        if (!res.ok) {
          throw new Error(
            await parseErrorResponse(res, "Kunde inte byta ägare"),
          );
        }
      }
      setTargetUser(null);
      router.refresh();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Kunde inte uppdatera medlemmen",
      );
    } finally {
      setUserActionBusy(false);
    }
  }

  function closeModals() {
    setTargetTenant(null);
    setTargetUser(null);
    setModalError("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Sök organisation, subdomän, medlem…"
        />
        <SegmentedControl
          label="Filtrera arbetsytor"
          value={segmentFilter}
          onChange={setSegmentFilter}
          className="self-start"
          options={SEGMENT_FILTERS.map((s) => ({
            value: s.key,
            label: s.label,
            count: tenants.filter(s.match).length,
          }))}
        />
      </div>

      <ErrorMessage message={error} />

      <DataTable
        columns={COLUMNS}
        sort={sort}
        onSort={toggleSort}
        emptyText={
          visible.length > 0
            ? null
            : tenants.length === 0
              ? "Inga arbetsytor än."
              : "Inga arbetsytor matchar filtret."
        }
      >
        {visible.map((t) => (
          <tr
            key={t.id}
            onClick={() => setSelectedTenantId(t.id)}
            className={`${rowClassFor(t.id === selectedTenantId)} cursor-pointer`}
          >
            <td className={cellPrimary}>
              <TruncatedText text={t.name} className="max-w-32" />
            </td>
            <td
              className={`${cellMuted} font-mono`}
              onClick={(e) => e.stopPropagation()}
            >
              <a
                href={tenantUrl(t.slug, CAMPAIGNS_PATH)}
                target="_blank"
                rel="noreferrer"
                onClick={(e) => handleOpenWorkspace(e, t.slug)}
                className="inline-flex items-center gap-1 text-pink-600"
              >
                <TruncatedText
                  text={`${t.slug}.${ROOT_DOMAIN}`}
                  className="max-w-36 hover:underline"
                />
                <span aria-hidden>↗</span>
              </a>
            </td>
            <td className={cellMuted}>
              {getOwnerEmail(t) ? (
                <TruncatedText text={getOwnerEmail(t)} className="max-w-36" />
              ) : (
                "—"
              )}
            </td>
            <td className={`${cellData} text-right`}>{t.users.length}</td>
            <td
              className={`${t._count.campaigns === 0 ? cellMeta : cellData} text-right`}
            >
              {t._count.campaigns}
            </td>
            <td className={cellMeta}>{formatDate(t.createdAt)}</td>
            <td className={cellActions} onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setSelectedTenantId(t.id)}
                className={`${buttonSecondary} ${buttonSm}`}
              >
                Detaljer
              </button>
            </td>
          </tr>
        ))}
      </DataTable>

      {selectedTenant && (
        <Drawer
          title={selectedTenant.name}
          subtitle={
            <span className="font-mono">
              {selectedTenant.slug}.{ROOT_DOMAIN}
            </span>
          }
          onClose={() => setSelectedTenantId(null)}
          actions={
            <a
              href={tenantUrl(selectedTenant.slug, CAMPAIGNS_PATH)}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => handleOpenWorkspace(e, selectedTenant.slug)}
              className={`${buttonSecondary} ${buttonSm}`}
            >
              Öppna arbetsyta
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </a>
          }
          footer={
            <button
              type="button"
              onClick={() => setTargetTenant(selectedTenant)}
              className={`${buttonDangerSoft} ${buttonSm}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
              Radera arbetsyta
            </button>
          }
        >
          <div className={`${cardClass} divide-y divide-gray-200`}>
            <DetailRow label="Kampanjer">
              <span className="tabular-nums">
                {selectedTenant._count.campaigns}
              </span>
            </DetailRow>
            <DetailRow label="AI">
              {selectedTenant.hasCustomAiKey ? (
                <>
                  <KeyRound className="h-3.5 w-3.5 text-pink-600" aria-hidden />
                  Egen nyckel
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5 text-gray-400" aria-hidden />
                  Global standard
                </>
              )}
              {selectedTenant.aiModel && (
                <span className={`truncate font-mono font-normal ${mutedText}`}>
                  {selectedTenant.aiModel}
                </span>
              )}
            </DetailRow>
            <DetailRow label="ID">
              <code className="truncate font-mono">{selectedTenant.id}</code>
              <CopyButton text={selectedTenant.id} />
            </DetailRow>
            <DetailRow label="Skapad">
              <span className="tabular-nums">
                {formatDate(selectedTenant.createdAt)}
              </span>
            </DetailRow>
          </div>

          <DrawerSection title="Medlemmar" count={selectedTenant.users.length}>
            {selectedTenant.users.length === 0 ? (
              <div
                className={`${cardClass} px-4 py-8 text-center ${mutedText}`}
              >
                Inga medlemmar.
              </div>
            ) : (
              <ul className={`${cardClass} overflow-hidden ${userListClass}`}>
                {selectedTenant.users.map((u) => {
                  const roleBadge = ROLE_BADGE[u.role];
                  return (
                    <UserRow
                      key={u.id}
                      email={u.email}
                      className="px-4"
                      badges={
                        <span className={roleBadge.className}>
                          {roleBadge.label}
                        </span>
                      }
                      meta={`Gick med ${formatDate(u.createdAt)}`}
                      actions={
                        u.role === "MEMBER" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setTargetUser({
                                  ...u,
                                  tenantId: selectedTenant.id,
                                  action: "makeOwner",
                                })
                              }
                              className={`${buttonSecondary} ${buttonSm}`}
                            >
                              <Crown className="h-3.5 w-3.5" aria-hidden />
                              Gör till ägare
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setTargetUser({
                                  ...u,
                                  tenantId: selectedTenant.id,
                                  action: "remove",
                                })
                              }
                              className={`${buttonDangerSoft} ${buttonSm}`}
                            >
                              <UserMinus className="h-3.5 w-3.5" aria-hidden />
                              Ta bort
                            </button>
                          </>
                        )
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
        isOpen={!!targetTenant}
        title={targetTenant ? `Radera ${targetTenant.name}?` : ""}
        description="Arbetsytan och dess kampanjer raderas permanent."
        confirmText="Radera"
        pending={deleting}
        onConfirm={handleConfirmDelete}
        onClose={closeModals}
      >
        <ErrorMessage message={modalError} />
      </ConfirmModal>

      <ConfirmModal
        isOpen={!!targetUser}
        variant={targetUser?.action === "makeOwner" ? "primary" : "danger"}
        title={
          targetUser?.action === "makeOwner"
            ? `Gör ${targetUser.email} till ägare?`
            : targetUser?.action === "delete"
              ? "Radera kontot?"
              : "Ta bort från arbetsytan?"
        }
        description={
          !targetUser
            ? ""
            : targetUser.action === "makeOwner"
              ? `${targetUser.email} blir ny ägare för arbetsytan.`
              : targetUser.action === "delete"
                ? `${targetUser.email} raderas permanent.`
                : `${targetUser.email} förlorar åtkomsten till arbetsytan.`
        }
        confirmText={
          targetUser?.action === "makeOwner"
            ? "Gör till ägare"
            : targetUser?.action === "delete"
              ? "Radera konto"
              : "Ta bort"
        }
        pending={userActionBusy}
        onConfirm={handleConfirmUserAction}
        onClose={closeModals}
      >
        <ErrorMessage message={modalError} />
      </ConfirmModal>
    </div>
  );
}
