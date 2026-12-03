"use client";

import { useCallback, useState } from "react";
import { Download } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, PageHeader, Spinner } from "@/components/ui";
import { BankBadge } from "@/components/bank-badge";
import { DatePicker } from "@/components/date-picker";
import { CategoryIcon } from "@/components/icons";
import { DataTable } from "@/components/data-table";
import { api } from "@/lib/client-api";
import { useLoader } from "@/lib/data-events";
import { ACCOUNT_TYPE_LABELS } from "@/lib/defaults";
import { monthOf, monthRange, shiftMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { useAuthCurrency } from "@/lib/use-currency";
import type { AccountRow, CategoryTotal, Totals } from "@/lib/types";

type ReportData = {
  from: string;
  to: string;
  totals: Totals;
  expenseByCategory: CategoryTotal[];
  incomeByCategory: CategoryTotal[];
  accounts: AccountRow[];
};

function yearRange(year: number) {
  return { from: `${year}-01-01`, to: `${year}-12-31` };
}

export default function ReportsPage() {
  const currency = useAuthCurrency();
  const initial = monthRange(monthOf());
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [applied, setApplied] = useState({ from: initial.from, to: initial.to });
  const [validation, setValidation] = useState<string | null>(null);

  const load = useCallback(() => api<ReportData>(`/api/reports?from=${applied.from}&to=${applied.to}`), [applied]);
  const { data, error, loading } = useLoader(load, [applied.from, applied.to]);

  function apply(next: { from: string; to: string }) {
    if (next.from > next.to) {
      setValidation("The start date must be on or before the end date");
      return;
    }
    setValidation(null);
    setFrom(next.from);
    setTo(next.to);
    setApplied(next);
  }

  const presets = (() => {
    const thisMonth = monthRange(monthOf());
    const lastMonth = monthRange(shiftMonth(monthOf(), -1));
    const year = new Date().getFullYear();
    return [
      { label: "This month", range: thisMonth },
      { label: "Last month", range: lastMonth },
      { label: "This year", range: yearRange(year) },
      { label: "Last 12 months", range: { from: monthRange(shiftMonth(monthOf(), -11)).from, to: thisMonth.to } },
    ];
  })();

  const exportHref = `/api/reports/export?from=${applied.from}&to=${applied.to}`;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Reports"
        subtitle="Break any period down by category and account."
        action={
          <a href={exportHref} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold hover:bg-surface-2">
            <Download className="h-4 w-4" /> Export CSV
          </a>
        }
      />

      <Card className="grid gap-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((p) => (
            <Button key={p.label} variant="secondary" className="min-h-11 px-3 text-xs" onClick={() => apply(p.range)}>
              {p.label}
            </Button>
          ))}
        </div>
        <form
          className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            apply({ from, to });
          }}
        >
          <Field label="From" htmlFor="rep-from">
            <DatePicker id="rep-from" label="From" value={from} onChange={setFrom} className="glass-field w-full justify-start rounded-2xl text-[15px]" />
          </Field>
          <Field label="To" htmlFor="rep-to">
            <DatePicker id="rep-to" label="To" value={to} onChange={setTo} className="glass-field w-full justify-start rounded-2xl text-[15px]" />
          </Field>
          <Button type="submit" className="min-h-11">
            Apply
          </Button>
        </form>
        {validation && <Alert>{validation}</Alert>}
      </Card>

      {loading && !data ? (
        <Spinner label="Building report" />
      ) : error || !data ? (
        <Alert>{error ?? "Could not load report"}</Alert>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryTile label="Income" value={formatMoney(data.totals.income, currency)} tone="text-income" />
            <SummaryTile label="Spending" value={formatMoney(data.totals.expense, currency)} tone="text-spend" />
            <SummaryTile label="Net" value={formatMoney(data.totals.net, currency, { signed: true })} tone={data.totals.net >= 0 ? "text-income" : "text-spend"} />
          </div>

          <div className="grid gap-6">
            <BreakdownCard title="Spending by category" rows={data.expenseByCategory} total={data.totals.expense} currency={currency} />
            <BreakdownCard title="Income by category" rows={data.incomeByCategory} total={data.totals.income} currency={currency} />
          </div>

          <Card>
            <h2 className="display-num mb-4 text-xl font-semibold">Account balances today</h2>
            <DataTable
              bare
              caption="Account balances today"
              rows={data.accounts.filter((a) => !a.archived)}
              rowKey={(a) => a.id}
              columns={[
                {
                  key: "name",
                  header: "Account",
                  mobile: "title",
                  cell: (a) => (
                    <span className="flex min-w-0 items-center gap-3">
                      <BankBadge
                        name={a.name}
                        color={a.color}
                        size={28}
                        fallback={<span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden="true" />}
                      />
                      <span className="truncate">{a.name}</span>
                    </span>
                  ),
                },
                { key: "type", header: "Type", mobile: "meta", cell: (a) => ACCOUNT_TYPE_LABELS[a.type] },
                {
                  key: "balance",
                  header: "Balance",
                  mobile: "amount",
                  align: "right",
                  cell: (a) => <span className={a.balance < 0 ? "text-spend" : ""}>{formatMoney(a.balance, currency)}</span>,
                },
              ]}
            />
          </Card>
        </>
      )}
    </div>
  );
}

function SummaryTile({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className={`display-num mt-1 text-2xl font-semibold ${tone}`}>{value}</p>
    </Card>
  );
}

function BreakdownCard({ title, rows, total, currency }: { title: string; rows: CategoryTotal[]; total: number; currency: string }) {
  return (
    <Card>
      <h2 className="display-num mb-4 text-xl font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <EmptyState title="Nothing here" body="No transactions in this period." />
      ) : (
        <DataTable
          bare
          caption={title}
          rows={rows}
          rowKey={(r) => r.categoryId ?? "none"}
          columns={[
            {
              key: "name",
              header: "Category",
              mobile: "title",
              cell: (r) => (
                <span className="flex min-w-0 items-center gap-3">
                  <CategoryIcon name={r.icon ?? "tag"} color={r.color ?? "#64748b"} className="h-8 w-8 shrink-0 rounded-xl" />
                  <span className="truncate">{r.name ?? "Uncategorised"}</span>
                </span>
              ),
            },
            {
              key: "count",
              header: "Transactions",
              mobile: "meta",
              align: "right",
              cell: (r) => <span>{r.count === 1 ? "1 transaction" : `${r.count} transactions`}</span>,
            },
            {
              key: "share",
              header: "Share",
              mobile: "meta",
              cell: (r) => <ShareBar pct={total ? Math.round((r.total / total) * 100) : 0} color={r.color ?? "#64748b"} />,
            },
            {
              key: "total",
              header: "Amount",
              mobile: "amount",
              align: "right",
              cell: (r) => formatMoney(r.total, currency),
            },
          ]}
        />
      )}
    </Card>
  );
}

function ShareBar({ pct, color }: { pct: number; color: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className="h-2 w-20 overflow-hidden rounded-full bg-surface-2"
        role="img"
        aria-label={`${pct}% of the total`}
      >
        <span className="block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: color }} />
      </span>
      <span className="num w-9 text-xs font-semibold">{pct}%</span>
    </span>
  );
}
