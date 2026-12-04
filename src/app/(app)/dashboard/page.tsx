"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowUpRight, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { Alert, Button, Card, EmptyState, Spinner } from "@/components/ui";
import { MonthSwitcher } from "@/components/month-switcher";
import { BankBadge } from "@/components/bank-badge";
import { TransactionList, type TxRow } from "@/components/transaction-list";
import { TransactionForm, type EditableTransaction } from "@/components/transaction-form";
import { CategoryDonut, TrendChart } from "@/components/charts";
import { CategoryIcon, getIcon } from "@/components/icons";
import { LoansCard } from "@/components/loans-card";
import { api } from "@/lib/client-api";
import { useLoanRemindersContext } from "@/lib/use-loan-reminders";
import { useLoader } from "@/lib/data-events";
import { monthOf } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { DashboardData } from "@/lib/types";

// Section header link: 44px tall tap area, pulled back with negative margins so the header row keeps its height.
const SECTION_LINK = "-my-3 -mr-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-bold text-brand hover:underline";

export default function DashboardPage() {
  const [month, setMonth] = useState(() => monthOf());
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableTransaction | null>(null);
  const load = useCallback(() => api<DashboardData>(`/api/dashboard?month=${month}`), [month]);
  const { data, error, loading } = useLoader(load, [month]);
  const hasLoanReminder = useLoanRemindersContext().summary.attention.length > 0;

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(row: TxRow) {
    setEditing(row);
    setFormOpen(true);
  }

  if (loading && !data) return <Spinner label="Loading your overview" />;
  if (error || !data) return <Alert>{error ?? "Could not load the overview."}</Alert>;

  const cur = data.currency;
  const activeAccounts = data.accounts.filter((a) => !a.archived);
  const hasActivity = data.totals.incomeCount + data.totals.expenseCount > 0;
  const topCategories = data.expenseByCategory.filter((c) => c.total > 0);
  const budgetLimit = data.budgets.reduce((s, b) => s + b.amount, 0);
  const budgetSpent = data.budgets.reduce((s, b) => s + b.spent, 0);
  const budgetPct = budgetLimit ? Math.min(100, Math.round((budgetSpent / budgetLimit) * 100)) : 0;

  return (
    <div className="grid gap-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-muted">Your money this month</p>
          <h1 className="display-num text-3xl font-bold tracking-tight sm:text-4xl">Overview</h1>
        </div>
        <MonthSwitcher month={month} onChange={setMonth} />
      </header>

      {/* Reminders lead the page when a loan is overdue or due soon; otherwise loans sit quietly in the side column. */}
      {hasLoanReminder && <LoansCard currency={data.currency} variant="reminder" />}

      {/* Hero: balance and month flow */}
      <section aria-labelledby="balance-heading" className="hero-glass rounded-[32px] p-6 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -top-14 -right-10 h-48 w-48 rounded-full bg-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-20 h-36 w-36 rounded-full bg-sun/40 blur-2xl" />
        <p id="balance-heading" className="text-sm font-semibold text-white/90">
          Total balance · {activeAccounts.length} {activeAccounts.length === 1 ? "wallet" : "wallets"}
        </p>
        <p className="display-num mt-1 text-4xl font-bold tracking-tight sm:text-6xl">{formatMoney(data.totalBalance, cur)}</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          <FlowPill label="Money in" value={formatMoney(data.totals.income, cur, { compact: true })} icon={<TrendingUp className="h-4 w-4" />} />
          <FlowPill label="Money out" value={formatMoney(data.totals.expense, cur, { compact: true })} icon={<TrendingDown className="h-4 w-4" />} />
        </div>

        {budgetLimit > 0 && (
          <div className="mt-5">
            <div className="flex justify-between text-xs font-semibold text-white/90">
              <span>Budgets used</span>
              <span className="num">{budgetPct}%</span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={budgetPct} aria-label="Budgets used this month">
              <div className="h-full rounded-full bg-white transition-[width]" style={{ width: `${budgetPct}%` }} />
            </div>
          </div>
        )}
      </section>

      {/* Wallets */}
      <section aria-labelledby="wallets-heading" className="grid gap-3">
        <div className="flex items-center justify-between">
          <h2 id="wallets-heading" className="display-num text-xl font-bold">Wallets</h2>
          <Link href="/accounts" className={SECTION_LINK}>
            Manage <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0 [scrollbar-width:none]">
          {activeAccounts.map((a) => {
            const Icon = getIcon(a.icon);
            return (
              <li key={a.id} className="snap-start">
                <Link href="/accounts" className="glass glass-tile block w-44 p-4">
                  <BankBadge
                    name={a.name}
                    color={a.color}
                    size={36}
                    fallback={
                      <span className="grid h-9 w-9 place-items-center rounded-xl shadow-sm" style={{ backgroundColor: "var(--surface)", color: a.color }}>
                        <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                      </span>
                    }
                  />
                  <span className="mt-3 block truncate text-sm font-semibold">{a.name}</span>
                  <span className={`num mt-0.5 block truncate text-lg font-bold ${a.balance < 0 ? "text-spend" : ""}`}>{formatMoney(a.balance, cur, { compact: true })}</span>
                </Link>
              </li>
            );
          })}
          {activeAccounts.length === 0 && (
            <li className="w-full">
              <EmptyState title="No wallets yet" body="Add a cash wallet or bank account to start tracking." action={<Link href="/accounts" className="font-bold text-brand hover:underline">Add a wallet</Link>} />
            </li>
          )}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card className="glass-clear">
            <div className="mb-4">
              <h2 className="display-num text-xl font-bold">Cash flow</h2>
              <p className="text-sm text-muted">Money in and out, last six months</p>
            </div>
            {hasActivity || data.trend.some((t) => t.income || t.expense) ? (
              <TrendChart data={data.trend} currency={cur} />
            ) : (
              <EmptyState title="No activity yet" body="Add your first income or expense to see the trend." />
            )}
          </Card>

          <Card className="glass-clear">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="display-num text-xl font-bold">Recent</h2>
              <Link href="/transactions" className={SECTION_LINK}>
                See all <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            {data.recent.length === 0 ? (
              <EmptyState
                title="Nothing recorded yet"
                body="Tap the + button, type an amount and pick a category. That is all it takes."
                action={<Button onClick={openNew}><Plus className="h-4 w-4" /> Add your first entry</Button>}
              />
            ) : (
              <TransactionList rows={data.recent} currency={cur} onSelect={openEdit} bare />
            )}
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <h2 className="display-num text-xl font-bold">Where it went</h2>
            <p className="mb-4 text-sm text-muted">Spending by category this month</p>
            {topCategories.length === 0 ? (
              <EmptyState title="No spending yet" body="Expenses appear here, grouped by category." />
            ) : (
              <>
                <CategoryDonut data={topCategories.map((c) => ({ name: c.name ?? "Uncategorised", total: c.total, color: c.color }))} currency={cur} />
                <ul className="mt-4 grid gap-2.5">
                  {topCategories.slice(0, 6).map((c) => {
                    const pct = data.totals.expense ? Math.round((c.total / data.totals.expense) * 100) : 0;
                    return (
                      <li key={c.categoryId ?? "none"} className="flex items-center gap-3 text-sm">
                        <CategoryIcon name={c.icon ?? "tag"} color={c.color ?? "#64748b"} className="h-8 w-8 rounded-xl" />
                        <span className="min-w-0 flex-1 truncate font-semibold">{c.name ?? "Uncategorised"}</span>
                        <span className="num text-xs text-muted">{pct}%</span>
                        <span className="num w-24 text-right font-bold">{formatMoney(c.total, cur, { compact: true })}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>

          <Card>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="display-num text-xl font-bold">Budgets</h2>
              <Link href="/budgets" className={SECTION_LINK}>
                Manage <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            {data.budgets.length === 0 ? (
              <EmptyState title="No budgets set" body="Give a category a monthly limit and watch the bar fill." action={<Link href="/budgets" className="font-bold text-brand hover:underline">Set a budget</Link>} />
            ) : (
              <ul className="grid gap-4">
                {data.budgets.slice(0, 5).map((b) => {
                  const ratio = b.amount ? b.spent / b.amount : 0;
                  const over = ratio > 1;
                  return (
                    <li key={b.id} className="grid gap-2">
                      <div className="flex items-center gap-2 text-sm">
                        <CategoryIcon name={b.categoryIcon} color={b.categoryColor} className="h-7 w-7 rounded-lg" />
                        <span className="min-w-0 flex-1 truncate font-semibold">{b.categoryName}</span>
                        <span className={`num text-xs font-bold ${over ? "text-spend" : "text-muted"}`}>
                          {formatMoney(b.spent, cur, { compact: true })} / {formatMoney(b.amount, cur, { compact: true })}
                        </span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(ratio * 100))} aria-label={`${b.categoryName} budget used`}>
                        <div className="h-full rounded-full transition-[width]" style={{ width: `${Math.min(100, ratio * 100)}%`, backgroundColor: over ? "var(--spend)" : ratio > 0.8 ? "var(--sun)" : b.categoryColor }} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          {!hasLoanReminder && <LoansCard currency={cur} variant="summary" />}

          {data.goals.length > 0 && (
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="display-num text-xl font-bold">Goals</h2>
                <Link href="/goals" className={SECTION_LINK}>
                  Manage <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
              <ul className="grid gap-4">
                {data.goals.slice(0, 3).map((g) => {
                  const pct = g.targetAmount ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100)) : 0;
                  return (
                    <li key={g.id} className="grid gap-1.5">
                      <div className="flex justify-between text-sm">
                        <span className="font-semibold">{g.name}</span>
                        <span className="num font-bold text-muted">{pct}%</span>
                      </div>
                      <div className="h-2.5 overflow-hidden rounded-full bg-surface-2">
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


      <TransactionForm open={formOpen} onClose={() => setFormOpen(false)} currency={cur} editing={editing} onDeleted={() => setEditing(null)} />
    </div>
  );
}

function FlowPill({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <div className="min-w-0 rounded-[20px] border border-white/35 bg-white/15 p-3.5 shadow-[inset_0_1px_1px_rgb(255_255_255/0.48)] backdrop-blur-sm">
      <p className="flex items-center gap-1.5 text-xs font-semibold text-white/90">
        {icon}
        {label}
      </p>
      <p className="num mt-1 truncate text-lg font-bold">{value}</p>
    </div>
  );
}

