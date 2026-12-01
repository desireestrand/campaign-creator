"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Pencil, X } from "lucide-react";
import type { SlugStatus } from "@prisma/client";
import ConfirmModal from "@/components/ui/ConfirmModal";
import DataTable, {
  cellActions,
  cellClass,
  cellMeta,
  cellMuted,
  cellPrimary,
  rowClass,
} from "@/components/ui/DataTable";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field from "@/components/ui/Field";
import SearchInput from "@/components/ui/SearchInput";
import SegmentedControl from "@/components/ui/SegmentedControl";
import TruncatedText from "@/components/ui/TruncatedText";
import { useSortedRows, type Column } from "@/components/ui/SortableTable";
import type { AdminTenant } from "@/components/admin/TenantTable";
import { updateTenantSlug } from "@/utils/adminService";
import { formatDate } from "@/utils/format";
import type { TenantSlugAction } from "@/validators/adminValidator";
import { ROOT_DOMAIN, workspaceHost } from "@/lib/domain";
import {
  badgeDanger,
  badgeSuccess,
  badgeWarn,
  buttonPrimary,
  buttonSecondary,
  buttonSm,
  codePillClass,
  inputSingleClass,
  mutedText,
} from "@/utils/styles";

type FilterKey = "ALL" | SlugStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "ALL", label: "Alla" },
  { key: "PENDING", label: "Väntar" },
  { key: "APPROVED", label: "Godkända" },
  { key: "DECLINED", label: "Nekade" },
];

const STATUS_BADGE: Record<SlugStatus, { label: string; className: string }> = {
  PENDING: { label: "Väntar", className: badgeWarn },
  APPROVED: { label: "Godkänd", className: badgeSuccess },
  DECLINED: { label: "Nekad", className: badgeDanger },
};

function getOwnerEmail(t: AdminTenant): string {
  return (
    t.users.find((u) => u.role === "OWNER")?.email ?? t.users[0]?.email ?? ""
  );
}

const COLUMNS: Column<AdminTenant>[] = [
  { label: "Organisation", sort: (t) => t.name.toLowerCase(), firstDir: "asc" },
  { label: "Status", sort: (t) => t.slugStatus, firstDir: "asc" },
  { label: "Nuvarande subdomän", sort: (t) => t.slug, firstDir: "asc" },
  {
    label: "Begärd subdomän",
    sort: (t) => (t.slugStatus !== "APPROVED" ? (t.requestedSlug ?? "") : ""),
    firstDir: "asc",
  },
  {
    label: "Ägare",
    sort: (t) => getOwnerEmail(t).toLowerCase(),
    firstDir: "asc",
  },
  {
    label: "Skapad",
    sort: (t) => new Date(t.createdAt).getTime(),
    firstDir: "desc",
  },
  { label: "Åtgärder", alignRight: true, srOnly: true, pinned: true },
];

export default function SubdomainQueueTable({
  tenants,
  pendingOnly = false,
}: {
  tenants: AdminTenant[];
  pendingOnly?: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [approveTarget, setApproveTarget] = useState<AdminTenant | null>(null);
  const [assignTarget, setAssignTarget] = useState<AdminTenant | null>(null);
  const [assignSlug, setAssignSlug] = useState("");

  const baseList = useMemo(() => {
    if (pendingOnly) {
      return tenants.filter(
        (t) => t.slugStatus === "PENDING" && Boolean(t.requestedSlug),
      );
    }
    return tenants;
  }, [tenants, pendingOnly]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return baseList.filter((t) => {
      if (!pendingOnly && filter !== "ALL" && t.slugStatus !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.slug.includes(q) ||
        (t.slugStatus !== "APPROVED" &&
          (t.requestedSlug?.includes(q) ?? false)) ||
        getOwnerEmail(t).toLowerCase().includes(q)
      );
    });
  }, [baseList, pendingOnly, filter, query]);

  const {
    sorted: visible,
    sort,
    toggleSort,
  } = useSortedRows(matches, COLUMNS, { label: "Skapad", dir: "desc" });

  async function handleAction(tenant: AdminTenant, action: TenantSlugAction) {
    setBusyId(tenant.id);
    setError("");
    try {
      await updateTenantSlug(tenant.id, action);
      setApproveTarget(null);
      setAssignTarget(null);
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Kunde inte uppdatera subdomän",
      );
    } finally {
      setBusyId(null);
    }
  }

  function openAssign(tenant: AdminTenant) {
    setError("");
    setAssignSlug(
      (tenant.slugStatus !== "APPROVED" ? tenant.requestedSlug : null) ??
        tenant.slug,
    );
    setAssignTarget(tenant);
  }

  function closeModals() {
    setApproveTarget(null);
    setAssignTarget(null);
    setError("");
  }

  const modalOpen = Boolean(approveTarget || assignTarget);

  return (
    <div className="space-y-4">
      {!pendingOnly && (
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Sök organisation, subdomän, ägare…"
          />
          <SegmentedControl
            label="Filtrera subdomäner"
            value={filter}
            onChange={setFilter}
            className="self-start"
            options={FILTERS.map((f) => ({
              value: f.key,
              label: f.label,
              count:
                f.key === "ALL"
                  ? baseList.length
                  : baseList.filter((t) => t.slugStatus === f.key).length,
            }))}
          />
        </div>
      )}

      {!modalOpen && <ErrorMessage message={error} />}

      <DataTable
        columns={COLUMNS}
        sort={sort}
        onSort={toggleSort}
        emptyText={
          visible.length > 0
            ? null
            : pendingOnly
              ? "Inga subdomäner väntar på godkännande."
              : "Inga subdomäner matchar filtret."
        }
      >
        {visible.map((t) => {
          const badge = STATUS_BADGE[t.slugStatus];
          const canReview =
            t.slugStatus === "PENDING" && Boolean(t.requestedSlug);
          const visibleRequestedSlug =
            t.slugStatus !== "APPROVED" ? t.requestedSlug : null;

          return (
            <tr key={t.id} className={rowClass}>
              <td className={cellPrimary}>
                <TruncatedText text={t.name} className="max-w-32" />
              </td>
              <td className={cellClass}>
                <span className={badge.className}>{badge.label}</span>
              </td>
              <td className={`${cellMuted} font-mono`}>
                <TruncatedText
                  text={workspaceHost(t.slug)}
                  className="max-w-36"
                />
              </td>
              {canReview ? (
                <td className={cellClass}>
                  <span className={`${codePillClass} inline-block max-w-36`}>
                    <TruncatedText
                      text={workspaceHost(visibleRequestedSlug ?? "")}
                    />
                  </span>
                </td>
              ) : visibleRequestedSlug ? (
                <td className={`${cellMeta} font-mono line-through`}>
                  <TruncatedText
                    text={workspaceHost(visibleRequestedSlug ?? "")}
                    className="max-w-36"
                  />
                </td>
              ) : (
                <td className={cellMeta}>—</td>
              )}
              <td className={cellMuted}>
                {getOwnerEmail(t) ? (
                  <TruncatedText text={getOwnerEmail(t)} className="max-w-36" />
                ) : (
                  "—"
                )}
              </td>
              <td className={cellMeta}>{formatDate(t.createdAt)}</td>
              <td className={cellActions}>
                {canReview ? (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => setApproveTarget(t)}
                      className={`${buttonPrimary} ${buttonSm}`}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden />
                      Godkänn
                    </button>
                    <button
                      type="button"
                      disabled={busyId === t.id}
                      onClick={() => handleAction(t, { action: "decline" })}
                      className={`${buttonSecondary} ${buttonSm}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden />
                      Neka
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={busyId === t.id}
                    onClick={() => openAssign(t)}
                    className={`${buttonSecondary} ${buttonSm}`}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Ändra
                  </button>
                )}
              </td>
            </tr>
          );
        })}
      </DataTable>

      <ConfirmModal
        isOpen={!!approveTarget}
        variant="primary"
        title={
          approveTarget
            ? `Godkänn ${workspaceHost(approveTarget.requestedSlug ?? "")}?`
            : ""
        }
        description={
          approveTarget
            ? `${approveTarget.name} byter adress från ${workspaceHost(approveTarget.slug)}.`
            : ""
        }
        confirmText="Godkänn"
        pending={!!approveTarget && busyId === approveTarget.id}
        onConfirm={() =>
          approveTarget && handleAction(approveTarget, { action: "approve" })
        }
        onClose={closeModals}
      >
        <ErrorMessage message={error} />
      </ConfirmModal>

      <ConfirmModal
        isOpen={!!assignTarget}
        variant="primary"
        title={assignTarget ? `Subdomän för ${assignTarget.name}` : ""}
        description="Arbetsytan flyttas direkt till den nya adressen."
        confirmText="Spara"
        pending={!!assignTarget && busyId === assignTarget.id}
        confirmDisabled={!assignSlug.trim()}
        onConfirm={() =>
          assignTarget &&
          handleAction(assignTarget, { action: "assign", slug: assignSlug })
        }
        onClose={closeModals}
      >
        <div className="space-y-3">
          <ErrorMessage message={error} />
          <Field label="Subdomän" htmlFor="assign-slug">
            <div className="flex items-center gap-2">
              <input
                id="assign-slug"
                type="text"
                autoFocus
                spellCheck={false}
                value={assignSlug}
                onChange={(e) => setAssignSlug(e.target.value.toLowerCase())}
                className={`${inputSingleClass} font-mono`}
              />
              <span className={`shrink-0 font-mono text-xs ${mutedText}`}>
                .{ROOT_DOMAIN}
              </span>
            </div>
          </Field>
        </div>
      </ConfirmModal>
    </div>
  );
}
