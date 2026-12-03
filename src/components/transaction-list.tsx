"use client";

import { ArrowRight } from "lucide-react";
import { formatMoney } from "@/lib/money";
import { BankBadge } from "./bank-badge";
import { CategoryIcon } from "./icons";
import { DataTable, type DataColumn } from "./data-table";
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
  bare = false,
}: {
  rows: TxRow[];
  currency: string;
  onSelect?: (row: TxRow) => void;
  /** Inside a card that already provides the surface. */
  bare?: boolean;
}) {
  const columns: DataColumn<TxRow>[] = [
    {
      key: "description",
      header: "Description",
      mobile: "title",
      cell: (row) => (
        <span className="flex min-w-0 items-center gap-3">
          {row.type === "transfer" ? (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-transfer/15 text-transfer">
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : (
            <CategoryIcon name={row.categoryIcon ?? "tag"} color={row.categoryColor ?? "#64748b"} className="h-9 w-9 shrink-0 rounded-xl" />
          )}
          <span className="min-w-0 truncate">
            {row.type === "transfer"
              ? `${row.accountName} → ${row.toAccountName ?? "?"}`
              : row.note || row.categoryName || (row.type === "income" ? "Income" : "Expense")}
          </span>
        </span>
      ),
    },
    {
      key: "date",
      header: "Date",
      mobile: "meta",
      cell: (row) => <span className="whitespace-nowrap">{DATE_FORMAT.format(new Date(`${row.occurredOn}T00:00:00Z`))}</span>,
    },
    {
      key: "category",
      header: "Category",
      mobile: "meta",
      hideBelow: "xl",
      cell: (row) => <span className="truncate">{row.type === "transfer" ? "Transfer" : row.categoryName ?? "No category"}</span>,
    },
    {
      key: "wallet",
      header: "Wallet",
      mobile: "meta",
      cell: (row) => (
        <span className="inline-flex min-w-0 items-center gap-2">
          <BankBadge name={row.accountName} size={24} fallback={null} />
          <span className="truncate">{row.accountName}</span>
        </span>
      ),
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      mobile: "amount",
      cell: (row) => (
        <span
          className={
            row.type === "income" ? "text-income" : row.type === "expense" ? "text-spend" : "text-transfer"
          }
        >
          {row.type === "income" ? "+" : row.type === "expense" ? "−" : ""}
          {formatMoney(row.amount, currency)}
        </span>
      ),
    },
  ];

  return (
    <DataTable
      caption="Transactions"
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      onRowSelect={onSelect}
      bare={bare}
    />
  );
}
