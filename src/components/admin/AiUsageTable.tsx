"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import ConfirmModal from "@/components/ui/ConfirmModal";
import DataTable, {
  cellActions,
  cellData,
  cellMeta,
  cellPrimary,
  rowClass,
} from "@/components/ui/DataTable";
import ErrorMessage from "@/components/ui/ErrorMessage";
import Field from "@/components/ui/Field";
import SearchInput from "@/components/ui/SearchInput";
import SegmentedControl from "@/components/ui/SegmentedControl";
import TruncatedText from "@/components/ui/TruncatedText";
import UsageBar, { usageLevel, type UsageLevel } from "@/components/ui/UsageBar";
import { useSortedRows, type Column } from "@/components/ui/SortableTable";
import { saveTenantAiLimit } from "@/utils/adminService";
import { formatNumber } from "@/utils/format";
import { MAX_AI_TOKEN_LIMIT } from "@/validators/adminValidator";
import {
  buttonSecondary,
  buttonSm,
  inputSingleClass,
} from "@/utils/styles";

export interface AiUsageRow {
  id: string;
  name: string;
  slug: string;
  limit: number | null;
  hasCustomAiKey: boolean;
  platformTokens: number;
}

type Filter = "ALL" | "NEAR" | "UNLIMITED";
type LimitMode = "LIMIT" | "UNLIMITED";

const share = (r: AiUsageRow) =>
  r.limit === null ? -1 : r.limit === 0 ? 1 : r.platformTokens / r.limit;

const FILTERS: { key: Filter; label: string; match: (r: AiUsageRow) => boolean }[] = [
  { key: "ALL", label: "Alla", match: () => true },
  {
    key: "NEAR",
    label: "Nära gränsen",
    match: (r) => usageLevel(r.platformTokens, r.limit) !== "ok",
  },
  { key: "UNLIMITED", label: "Utan gräns", match: (r) => r.limit === null },
];

const PERCENT_TEXT: Record<UsageLevel, string> = {
  ok: "",
  warning: "font-medium text-amber-700",
  exceeded: "font-medium text-red-600",
};

const COLUMNS: Column<AiUsageRow>[] = [
  {
    label: "Organisation",
    sort: (r) => r.name.toLowerCase(),
    firstDir: "asc",
    className: "w-[34%]",
  },
  {
    label: "Förbrukat",
    alignRight: true,
    sort: (r) => r.platformTokens,
    firstDir: "desc",
    className: "w-[16%]",
  },
  {
    label: "Gräns",
    alignRight: true,
    sort: (r) => r.limit ?? Number.MAX_SAFE_INTEGER,
    firstDir: "desc",
    className: "w-[16%]",
  },
  { label: "Andel", sort: share, firstDir: "desc" },
  {
    label: "Åtgärder",
    alignRight: true,
    srOnly: true,
    pinned: true,
    className: "w-24",
  },
];

export default function AiUsageTable({ rows }: { rows: AiUsageRow[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("ALL");
  const [target, setTarget] = useState<AiUsageRow | null>(null);
  const [mode, setMode] = useState<LimitMode>("LIMIT");
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const match = FILTERS.find((f) => f.key === filter)?.match ?? (() => true);
    return rows.filter(
      (r) =>
        match(r) &&
        (!q || r.name.toLowerCase().includes(q) || r.slug.includes(q)),
    );
  }, [rows, filter, query]);

  const {
    sorted: visible,
    sort,
    toggleSort,
  } = useSortedRows(matches, COLUMNS, { label: "Förbrukat", dir: "desc" });

  const parsed = Number(value.replace(/\s/g, ""));
  const validLimit =
    value.trim() !== "" &&
    Number.isInteger(parsed) &&
    parsed >= 0 &&
    parsed <= MAX_AI_TOKEN_LIMIT;

  function openEditor(row: AiUsageRow) {
    setTarget(row);
    setMode(row.limit === null ? "UNLIMITED" : "LIMIT");
    setValue(row.limit === null ? "" : String(row.limit));
    setError("");
  }

  async function handleSave() {
    if (!target) return;
    setSaving(true);
    setError("");
    try {
      await saveTenantAiLimit(target.id, mode === "UNLIMITED" ? null : parsed);
      setTarget(null);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte spara gränsen");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Sök organisation, subdomän…"
        />
        <SegmentedControl
          label="Filtrera arbetsytor"
          value={filter}
          onChange={setFilter}
          className="self-start"
          options={FILTERS.map((f) => ({
            value: f.key,
            label: f.label,
            count: rows.filter(f.match).length,
          }))}
        />
      </div>

      <DataTable
        columns={COLUMNS}
        sort={sort}
        onSort={toggleSort}
        fixed
        emptyText={
          visible.length > 0
            ? null
            : rows.length === 0
              ? "Inga arbetsytor än."
              : "Inga arbetsytor matchar filtret."
        }
      >
        {visible.map((r) => (
          <tr key={r.id} className={rowClass}>
            <td className={cellPrimary}>
              <div className="flex min-w-0 items-center gap-1.5">
                <TruncatedText text={r.name} />
                {r.hasCustomAiKey && (
                  <KeyRound
                    className="h-3.5 w-3.5 shrink-0 text-pink-600"
                    aria-label="Egen nyckel"
                  />
                )}
              </div>
            </td>
            <td
              className={`${r.platformTokens === 0 ? cellMeta : cellData} text-right`}
            >
              {formatNumber(r.platformTokens)}
            </td>
            <td className={`${r.limit === null ? cellMeta : cellData} text-right`}>
              {r.limit === null ? "—" : formatNumber(r.limit)}
            </td>
            <td className={cellMeta}>
              {r.limit === null ? (
                "—"
              ) : (
                <div className="flex items-center gap-3">
                  <UsageBar
                    used={r.platformTokens}
                    limit={r.limit}
                    label={`Andel av gränsen för ${r.name}`}
                    className="max-w-48 flex-1"
                  />
                  <span
                    className={`w-10 shrink-0 text-right ${PERCENT_TEXT[usageLevel(r.platformTokens, r.limit)]}`}
                  >
                    {Math.round(share(r) * 100)} %
                  </span>
                </div>
              )}
            </td>
            <td className={cellActions}>
              <button
                type="button"
                onClick={() => openEditor(r)}
                className={`${buttonSecondary} ${buttonSm}`}
              >
                Ändra
              </button>
            </td>
          </tr>
        ))}
      </DataTable>

      <ConfirmModal
        isOpen={!!target}
        variant="primary"
        title={target ? `AI-gräns för ${target.name}` : ""}
        confirmText="Spara"
        pending={saving}
        confirmDisabled={mode === "LIMIT" && !validLimit}
        onConfirm={handleSave}
        onClose={() => setTarget(null)}
      >
        <SegmentedControl
          label="Typ av gräns"
          value={mode}
          onChange={setMode}
          fullWidth
          options={[
            { value: "LIMIT", label: "Månadsgräns" },
            { value: "UNLIMITED", label: "Obegränsad" },
          ]}
        />

        {mode === "LIMIT" && (
          <Field
            label="Tokens per månad"
            htmlFor="ai-token-limit"
            aside={validLimit ? formatNumber(parsed) : undefined}
          >
            <input
              id="ai-token-limit"
              type="text"
              inputMode="numeric"
              autoFocus
              placeholder="2 000 000"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className={inputSingleClass}
            />
          </Field>
        )}

        <ErrorMessage message={error} />
      </ConfirmModal>
    </div>
  );
}
