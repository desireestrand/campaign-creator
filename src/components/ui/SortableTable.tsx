"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

const collator = new Intl.Collator("sv");

function compare(a, b) {
  return typeof a === "string" ? collator.compare(a, b) : a - b;
}

export function useSortedRows(rows, columns, initialSort) {
  const [sort, setSort] = useState(initialSort);

  const sorted = useMemo(() => {
    const by = columns.find((c) => c.label === sort.label).sort;
    const sign = sort.dir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => sign * compare(by(a), by(b)));
  }, [rows, columns, sort]);

  function toggleSort(col) {
    setSort((s) =>
      s.label === col.label
        ? { label: col.label, dir: s.dir === "asc" ? "desc" : "asc" }
        : { label: col.label, dir: col.firstDir },
    );
  }

  return { sorted, sort, toggleSort };
}

export function SortableTableHead({ columns, sort, onSort }) {
  return (
    <thead className="border-b bg-gray-50 text-gray-600">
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
              className={`px-5 py-4 font-medium ${
                col.alignRight ? "text-right" : ""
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
