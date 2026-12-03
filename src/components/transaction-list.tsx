"use client";

import { ArrowRight } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { CategoryIcon } from "./icons";
import type { EditableTransaction } from "./transaction-form";

export type TxRow = EditableTransaction & {
  accountName: string;
  toAccountName: string | null;
  categoryName: string | null;
  categoryColor: string | null;
  categoryIcon: string | null;
};

const DATE_FORMAT = new Intl.DateTimeFormat("en-US", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export function TransactionList({
  rows,
  currency,
  onSelect,
}: {
  rows: TxRow[];
  currency: string;
  onSelect?: (row: TxRow) => void;
}) {
  // Group consecutive rows by date (rows arrive sorted newest first).
  const groups: { date: string; items: TxRow[] }[] = [];
  for (const row of rows) {
    const last = groups[groups.length - 1];
    if (last && last.date === row.occurredOn) last.items.push(row);
    else groups.push({ date: row.occurredOn, items: [row] });
  }

  return (
    <div className="grid gap-5">
      {groups.map((group) => (
        <div key={group.date} className="grid gap-1">
          <p className="px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-muted">
            {DATE_FORMAT.format(new Date(`${group.date}T00:00:00Z`))}
          </p>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {group.items.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => onSelect?.(row)}
                  className="flex w-full min-h-16 items-center gap-3 px-4 py-3 text-left transition hover:bg-surface-2 focus-visible:bg-surface-2"
                >
                  {row.type === "transfer" ? (
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-transfer/15 text-transfer">
                      <ArrowRight className="h-5 w-5" aria-hidden="true" />
                    </span>
                  ) : (
                    <CategoryIcon name={row.categoryIcon ?? "tag"} color={row.categoryColor ?? "#64748b"} />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {row.type === "transfer"
                        ? `${row.accountName} → ${row.toAccountName ?? "?"}`
                        : row.note || row.categoryName || (row.type === "income" ? "Income" : "Expense")}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {row.type === "transfer"
                        ? "Transfer"
                        : [row.categoryName ?? "No category", row.accountName].join(" · ")}
                    </span>
                  </span>
                  <span
                    className={`num shrink-0 text-right font-semibold ${
                      row.type === "income" ? "text-income" : row.type === "expense" ? "text-spend" : "text-transfer"
                    }`}
                  >
                    {row.type === "income" ? "+" : row.type === "expense" ? "−" : ""}
                    {formatMoney(row.amount, currency)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
