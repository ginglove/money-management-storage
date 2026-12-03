"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowUpRight, TrendingDown, TrendingUp } from "lucide-react";
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from "@/components/ui";
import { MonthSwitcher } from "@/components/month-switcher";
import { TransactionList, type TxRow } from "@/components/transaction-list";
import { TransactionForm, type EditableTransaction } from "@/components/transaction-form";
import { CategoryDonut, TrendChart } from "@/components/charts";
import { CategoryIcon } from "@/components/icons";
import { api } from "@/lib/client-api";
import { useLoader } from "@/lib/data-events";
import { monthOf } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { DashboardData } from "@/lib/types";

export default function DashboardPage() {
  const [month, setMonth] = useState(() => monthOf());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableTransaction | null>(null);
  const load = useCallback(() => api<DashboardData>(`/api/dashboard?month=${month}`), [month]);
  const { data, error, loading } = useLoader(load, [month]);

  function openEdit(row: TxRow) {
    setEditing(row);
    setFormOpen(true);
  }

  if (loading && !data) return <Spinner label="Loading your overview" />;
  if (error || !data) return <Alert>{error ?? "Could not load the overview."}</Alert>;

  const cur = data.currency;
  const hasActivity = data.totals.incomeCount + data.totals.expenseCount > 0;
  const topCategories = data.expenseByCategory.filter((c) => c.total > 0);

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Overview"
        subtitle="Your balance, this month's flow and what needs attention."
        action={<MonthSwitcher month={month} onChange={setMonth} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          {/* Balance hero */}
          <section aria-labelledby="balance-heading" className="relative overflow-hidden rounded-[2rem] bg-forest p-6 text-forest-ink shadow-xl shadow-forest/20 sm:p-8">
            <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10" />
            <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 right-24 h-40 w-40 rounded-full bg-marigold/30" />
            <p id="balance-heading" className="text-sm font-medium opacity-80">
              Total balance · {data.accounts.filter((a) => !a.archived).length} accounts
            </p>
            <p className="display-num mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">
              {formatMoney(data.totalBalance, cur)}
            </p>
            <div className="mt-6 grid grid-cols-3 gap-2 sm:gap-4">
              <Stat label="Income" value={formatMoney(data.totals.income, cur, { compact: true })} icon={<TrendingUp className="h-4 w-4" />} />
              <Stat label="Spent" value={formatMoney(data.totals.expense, cur, { compact: true })} icon={<TrendingDown className="h-4 w-4" />} />
              <Stat label="Net" value={formatMoney(data.totals.net, cur, { compact: true, signed: true })} />
            </div>
          </section>

          <Card>
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="display-num text-xl font-semibold">Cash flow</h2>
                <p className="text-sm text-muted">Income vs. spending, last six months</p>
              </div>
            </div>
            {hasActivity || data.trend.some((t) => t.income || t.expense) ? (
              <TrendChart data={data.trend} currency={cur} />
            ) : (
              <EmptyState title="No activity yet" body="Add your first income or expense to see the trend." />
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="display-num text-xl font-semibold">Recent activity</h2>
              <Link href="/transactions" className="inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline">
                See all <ArrowUpRight className="h-4 w-4" />
              </Link>
            </div>
            {data.recent.length === 0 ? (
              <EmptyState
                title="Nothing recorded yet"
                body="Log a coffee, a paycheck or a transfer. Every entry updates your balances instantly."
                action={<Button onClick={() => { setEditing(null); setFormOpen(true); }}>Add transaction</Button>}
              />
            ) : (
              <TransactionList rows={data.recent} currency={cur} onSelect={openEdit} />
            )}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <h2 className="display-num text-xl font-semibold">Where it went</h2>
            <p className="mb-4 text-sm text-muted">Spending by category this month</p>
            {topCategories.length === 0 ? (
              <EmptyState title="No spending yet" body="Expenses will appear here, sorted by category." />
            ) : (
              <>
                <CategoryDonut
                  data={topCategories.map((c) => ({ name: c.name ?? "Uncategorised", total: c.total, color: c.color }))}
                  currency={cur}
                />
                <ul className="mt-4 grid gap-2">
                  {topCategories.slice(0, 6).map((c) => {
                    const pct = data.totals.expense ? Math.round((c.total / data.totals.expense) * 100) : 0;
                    return (
                      <li key={c.categoryId ?? "none"} className="flex items-center gap-3 text-sm">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: c.color ?? "#64748b" }} aria-hidden="true" />
                        <span className="min-w-0 flex-1 truncate">{c.name ?? "Uncategorised"}</span>
                        <span className="num text-muted">{pct}%</span>
                        <span className="num w-24 text-right font-semibold">{formatMoney(c.total, cur, { compact: true })}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="display-num text-xl font-semibold">Budgets</h2>
              <Link href="/budgets" className="text-sm font-semibold text-forest hover:underline">Manage</Link>
            </div>
            {data.budgets.length === 0 ? (
              <EmptyState title="No budgets set" body="Set a monthly limit per category to stay on track." action={<Link href="/budgets" className="font-semibold text-forest hover:underline">Set a budget</Link>} />
            ) : (
              <ul className="grid gap-4">
                {data.budgets.slice(0, 5).map((b) => {
                  const ratio = b.amount ? b.spent / b.amount : 0;
                  const over = ratio > 1;
                  return (
                    <li key={b.id} className="grid gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <CategoryIcon name={b.categoryIcon} color={b.categoryColor} className="h-7 w-7 rounded-xl" />
                        <span className="min-w-0 flex-1 truncate font-medium">{b.categoryName}</span>
                        <span className={`num text-xs font-semibold ${over ? "text-coral" : "text-muted"}`}>
                          {formatMoney(b.spent, cur, { compact: true })} / {formatMoney(b.amount, cur, { compact: true })}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(ratio * 100))} aria-label={`${b.categoryName} budget`}>
                        <div className={`h-full rounded-full transition-[width] ${over ? "bg-coral" : ratio > 0.8 ? "bg-marigold" : "bg-mint"}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="display-num text-xl font-semibold">Accounts</h2>
              <Link href="/accounts" className="text-sm font-semibold text-forest hover:underline">Manage</Link>
            </div>
            <ul className="grid gap-3">
              {data.accounts.filter((a) => !a.archived).map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: a.color }} aria-hidden="true" />
                    <span className="truncate text-sm font-medium">{a.name}</span>
                  </span>
                  <span className={`num text-sm font-semibold ${a.balance < 0 ? "text-coral" : ""}`}>{formatMoney(a.balance, cur)}</span>
                </li>
              ))}
            </ul>
          </Card>

          {data.goals.length > 0 && (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="display-num text-xl font-semibold">Goals</h2>
                <Link href="/goals" className="text-sm font-semibold text-forest hover:underline">Open</Link>
              </div>
              <ul className="grid gap-4">
                {data.goals.slice(0, 3).map((g) => {
                  const pct = g.targetAmount ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
                  return (
                    <li key={g.id} className="grid gap-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium">{g.name}</span>
                        <span className="num text-muted">{pct}%</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: g.color }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <TransactionForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        currency={cur}
        editing={editing}
        onDeleted={() => setEditing(null)}
      />
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/12 p-3 sm:p-4">
      <p className="flex items-center gap-1.5 text-xs font-medium opacity-80">
        {icon}
        {label}
      </p>
      <p className="num mt-1 truncate text-base font-semibold sm:text-lg">{value}</p>
    </div>
  );
}
