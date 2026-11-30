"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export type SortDir = "asc" | "desc";

export interface Column<Row> {
  label: string;
  sort?: (row: Row) => string | number;
  firstDir?: SortDir;
  alignRight?: boolean;
  srOnly?: boolean;
  /** Pin the column to the right edge (pair with `cellActions` on the body cells). */
  pinned?: boolean;
  className?: string;
}

export interface SortState {
  label: string;
  dir: SortDir;
}

const collator = new Intl.Collator("sv");

function compare(a: string | number, b: string | number) {
  return typeof a === "string" && typeof b === "string"
    ? collator.compare(a, b)
    : Number(a) - Number(b);
}

export function useSortedRows<Row>(
  rows: Row[],
  columns: Column<Row>[],
  initialSort: SortState,
) {
  const [sort, setSort] = useState<SortState>(initialSort);

  const sorted = useMemo(() => {
    const by = columns.find((c) => c.label === sort.label)?.sort;
    if (!by) return rows;
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => sign * compare(by(a), by(b)));
  }, [rows, columns, sort]);

  function toggleSort(col: Column<Row>) {
    setSort((s) =>
      s.label === col.label
        ? { label: col.label, dir: s.dir === "asc" ? "desc" : "asc" }
        : { label: col.label, dir: col.firstDir ?? "asc" },
    );
  }

  return { sorted, sort, toggleSort };
}

export function SortableTableHead<Row>({
  columns,
  sort,
  onSort,
}: {
  columns: Column<Row>[];
  sort: SortState;
  onSort: (col: Column<Row>) => void;
}) {
  return (
    <thead className="border-b border-gray-200 bg-gray-50 text-gray-600">
      <tr>
        {columns.map((col) => {
          const active = sort.label === col.label;
          const SortIcon = !active
            ? ArrowUpDown
            : sort.dir === "asc"
              ? ArrowUp
              : ArrowDown;
          return (
            <th
              key={col.label}
              scope="col"
              aria-sort={
                active
                  ? sort.dir === "asc"
                    ? "ascending"
                    : "descending"
                  : undefined
              }
              className={`px-4 py-3.5 font-medium ${
                col.alignRight ? "text-right" : ""
              } ${col.pinned ? "sticky right-0 z-10 bg-gray-50" : ""} ${
                col.className ?? ""
              }`}
            >
              {col.srOnly ? (
                <span className="sr-only">{col.label}</span>
              ) : col.sort ? (
                <button
                  type="button"
                  onClick={() => onSort(col)}
                  className={`inline-flex items-center gap-1.5 rounded hover:text-black ${
                    active ? "text-gray-900" : ""
                  }`}
                >
                  {col.label}
                  <SortIcon
                    className={`h-3.5 w-3.5 ${active ? "" : "text-gray-400"}`}
                    aria-hidden
                  />
                </button>
              ) : (
                col.label
              )}
            </th>
          );
        })}
      </tr>
    </thead>
  );
}
