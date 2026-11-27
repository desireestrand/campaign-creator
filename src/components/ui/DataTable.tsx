import type { ReactNode } from "react";
import {
  SortableTableHead,
  type Column,
  type SortState,
} from "@/components/ui/SortableTable";
import {
  cardClass,
  mutedText,
  textData,
  textMeta,
  textPrimary,
} from "@/utils/styles";

export default function DataTable<Row>({
  columns,
  sort,
  onSort,
  emptyText,
  fixed = false,
  children,
}: {
  columns: Column<Row>[];
  sort: SortState;
  onSort: (col: Column<Row>) => void;
  emptyText?: string | null;
  fixed?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`${cardClass} overflow-hidden`}>
      <div className="overflow-x-auto">
        <table
          className={`w-full min-w-180 text-left text-xs ${fixed ? "table-fixed" : ""}`}
        >
          <SortableTableHead columns={columns} sort={sort} onSort={onSort} />
          <tbody className="divide-y divide-gray-200">
            {emptyText ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className={`px-4 py-12 text-center ${mutedText}`}
                >
                  {emptyText}
                </td>
              </tr>
            ) : (
              children
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export const cellClass = "whitespace-nowrap px-4 py-0";
export const cellPrimary = `${cellClass} ${textPrimary}`;
export const cellData = `${cellClass} ${textData}`;
export const cellMuted = `${cellClass} ${mutedText}`;
export const cellMeta = `${cellClass} ${textMeta}`;
export const rowClass = "h-14 transition hover:bg-gray-50";
