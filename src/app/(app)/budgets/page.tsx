"use client";

import { useCallback, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { MonthSwitcher } from "@/components/month-switcher";
import { CategoryIcon } from "@/components/icons";
import { DataTable } from "@/components/data-table";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged, useLoader } from "@/lib/data-events";
import { monthOf } from "@/lib/dates";
import { formatMoney, toMinor } from "@/lib/money";
import { useAuthCurrency } from "@/lib/use-currency";
import type { BudgetRow, CategoryRow } from "@/lib/types";

type BudgetsResponse = { month: string; budgets: BudgetRow[] };

export default function BudgetsPage() {
  const currency = useAuthCurrency();
  const [month, setMonth] = useState(() => monthOf());
  const load = useCallback(
    async () => {
      const [b, c] = await Promise.all([
        api<BudgetsResponse>(`/api/budgets?month=${month}`),
        api<{ categories: CategoryRow[] }>("/api/categories"),
      ]);
      return { budgets: b.budgets, categories: c.categories.filter((x) => x.kind === "expense") };
    },
    [month],
  );
  const { data, error, loading } = useLoader(load, [month]);
  const [categoryId, setCategoryId] = useState("");
  const [amount, setAmount] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const available = useMemo(() => {
    const used = new Set((data?.budgets ?? []).map((b) => b.categoryId));
    return (data?.categories ?? []).filter((c) => !used.has(c.id));
  }, [data]);

  const totals = useMemo(() => {
    const list = data?.budgets ?? [];
    return {
      limit: list.reduce((s, b) => s + b.amount, 0),
      spent: list.reduce((s, b) => s + b.spent, 0),
    };
  }, [data]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    const major = Number(amount.replace(",", "."));
    if (!categoryId) return setFormError("Choose a category");
    if (!Number.isFinite(major) || major <= 0) return setFormError("Enter a monthly limit above zero");
    setSaving(true);
    try {
      await api("/api/budgets", { method: "POST", body: { categoryId, amount: toMinor(major, currency) } });
      setCategoryId("");
      setAmount("");
      notifyDataChanged({ title: "Budget saved", detail: "Applies to every month until you change it" });
    } catch (err) {
      setFormError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(b: BudgetRow) {
    if (!window.confirm(`Remove the budget for ${b.categoryName}?`)) return;
    try {
      await api(`/api/budgets/${b.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Budget removed", detail: b.categoryName });
    } catch (err) {
      setFormError(errorMessage(err));
    }
  }

  if (loading && !data) return <Spinner label="Loading budgets" />;
  if (error || !data) return <Alert>{error ?? "Could not load budgets"}</Alert>;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Budgets"
        subtitle={`Monthly limits per spending category. ${formatMoney(totals.spent, currency, { compact: true })} of ${formatMoney(totals.limit, currency, { compact: true })} used.`}
        action={<MonthSwitcher month={month} onChange={setMonth} />}
      />

      <div className="grid gap-6">
        <Card className="min-w-0">
          <h2 className="display-num mb-4 text-xl font-semibold">This month</h2>
          {data.budgets.length === 0 ? (
            <EmptyState title="No budgets yet" body="Add a limit for groceries or dining out and the progress bar fills as you spend." />
          ) : (
            <DataTable
              bare
              caption="Budgets this month"
              rows={data.budgets}
              rowKey={(b) => b.id}
              columns={[
                {
                  key: "category",
                  header: "Category",
                  mobile: "title",
                  cell: (b) => (
                    <span className="flex min-w-0 items-center gap-3">
                      <CategoryIcon name={b.categoryIcon} color={b.categoryColor} className="h-9 w-9 shrink-0 rounded-xl" />
                      <span className="truncate">{b.categoryName}</span>
                    </span>
                  ),
                },
                { key: "limit", header: "Limit", mobile: "meta", hideBelow: "xl", cell: (b) => <span className="num">of {formatMoney(b.amount, currency)}</span> },
                { key: "spent", header: "Spent", mobile: "amount", align: "right", cell: (b) => formatMoney(b.spent, currency) },
                {
                  key: "left",
                  header: "Remaining",
                  mobile: "meta",
                  hideBelow: "xl",
                  cell: (b) => {
                    const over = b.spent > b.amount;
                    return (
                      <span className={`num ${over ? "font-semibold text-spend" : ""}`}>
                        {over ? `Over by ${formatMoney(b.spent - b.amount, currency)}` : `${formatMoney(b.amount - b.spent, currency)} left`}
                      </span>
                    );
                  },
                },
                {
                  key: "progress",
                  header: "Progress",
                  mobile: "meta",
                  cell: (b) => <BudgetBar ratio={b.amount ? b.spent / b.amount : 0} label={`${b.categoryName} budget used`} />,
                },
                {
                  key: "remove",
                  header: "Actions",
                  mobile: "action",
                  cell: (b) => (
                    <button
                      type="button"
                      aria-label={`Remove budget for ${b.categoryName}`}
                      onClick={() => remove(b)}
                      className="inline-grid min-h-11 min-w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-spend"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  ),
                },
              ]}
            />
          )}
        </Card>

        <Card>
          <h2 className="display-num mb-4 text-xl font-semibold">Set a limit</h2>
          {data.categories.length === 0 ? (
            <p className="text-sm text-muted">Create an expense category first.</p>
          ) : available.length === 0 ? (
            <p className="text-sm text-muted">Every spending category already has a budget. Edit a category&apos;s limit above by re-entering it here.</p>
          ) : null}
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" noValidate>
            <Field label="Category" htmlFor="bud-cat">
              <Select id="bud-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">Choose…</option>
                {(available.length ? available : data.categories).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={`Monthly limit (${currency})`} htmlFor="bud-amt" hint="Applies to every month until you change it">
              <Input id="bud-amt" type="number" step="any" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            {formError && (
              <div className="sm:col-span-full">
                <Alert>{formError}</Alert>
              </div>
            )}
            <Button type="submit" className="min-h-11" disabled={saving || !categoryId}>
              {saving ? "Saving…" : "Save budget"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}

function BudgetBar({ ratio, label }: { ratio: number; label: string }) {
  const pct = Math.min(100, Math.round(ratio * 100));
  const tone = ratio > 1 ? "bg-spend" : ratio > 0.8 ? "bg-sun" : "bg-income";
  return (
    <span
      className="block h-2.5 w-28 max-w-full overflow-hidden rounded-full bg-surface-2"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-label={label}
    >
      <span className={`block h-full rounded-full transition-[width] ${tone}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
    </span>
  );
}
