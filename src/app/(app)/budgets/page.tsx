"use client";

import { useCallback, useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { MonthSwitcher } from "@/components/month-switcher";
import { CategoryIcon } from "@/components/icons";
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
      notifyDataChanged();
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
      notifyDataChanged();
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

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="display-num mb-4 text-xl font-semibold">This month</h2>
          {data.budgets.length === 0 ? (
            <EmptyState title="No budgets yet" body="Add a limit for groceries or dining out and the progress bar fills as you spend." />
          ) : (
            <ul className="grid gap-5">
              {data.budgets.map((b) => {
                const ratio = b.amount ? b.spent / b.amount : 0;
                const over = ratio > 1;
                return (
                  <li key={b.id} className="grid gap-2">
                    <div className="flex items-center gap-3">
                      <CategoryIcon name={b.categoryIcon} color={b.categoryColor} className="h-9 w-9 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{b.categoryName}</p>
                        <p className={`num text-xs ${over ? "font-semibold text-coral" : "text-muted"}`}>
                          {over
                            ? `Over by ${formatMoney(b.spent - b.amount, currency)}`
                            : `${formatMoney(Math.max(0, b.amount - b.spent), currency)} left`}
                        </p>
                      </div>
                      <span className="num text-sm text-muted">
                        {formatMoney(b.spent, currency)} / {formatMoney(b.amount, currency)}
                      </span>
                      <button type="button" aria-label={`Remove budget for ${b.categoryName}`} onClick={() => remove(b)} className="grid h-9 w-9 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-coral">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, Math.round(ratio * 100))} aria-label={`${b.categoryName} budget used`}>
                      <div className={`h-full rounded-full transition-[width] ${over ? "bg-coral" : ratio > 0.8 ? "bg-marigold" : "bg-mint"}`} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card className="h-fit">
          <h2 className="display-num mb-4 text-xl font-semibold">Set a limit</h2>
          {data.categories.length === 0 ? (
            <p className="text-sm text-muted">Create an expense category first.</p>
          ) : available.length === 0 ? (
            <p className="text-sm text-muted">Every spending category already has a budget. Edit a category&apos;s limit above by re-entering it here.</p>
          ) : null}
          <form onSubmit={save} className="grid gap-4" noValidate>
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
            {formError && <Alert>{formError}</Alert>}
            <Button type="submit" disabled={saving || !categoryId}>
              {saving ? "Saving…" : "Save budget"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
