"use client";

import { useCallback, useMemo, useState } from "react";
import { Download, Search, SlidersHorizontal } from "lucide-react";
import { Alert, Button, Card, EmptyState, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { MonthSwitcher } from "@/components/month-switcher";
import { TransactionList, type TxRow } from "@/components/transaction-list";
import { TransactionForm, type EditableTransaction, type CategoryOption, type AccountOption } from "@/components/transaction-form";
import { api } from "@/lib/client-api";
import { useLoader } from "@/lib/data-events";
import { monthOf, monthRange } from "@/lib/dates";
import { useAuthCurrency } from "@/lib/use-currency";
import { formatMoney } from "@/lib/money";

const PAGE_SIZE = 50;

export default function TransactionsPage() {
  const currency = useAuthCurrency();
  const [month, setMonth] = useState(() => monthOf());
  const [allTime, setAllTime] = useState(false);
  const [type, setType] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<EditableTransaction | null>(null);

  const filterKey = `${allTime ? "all" : month}|${type}|${accountId}|${categoryId}|${q}`;

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (!allTime) params.set("month", month);
    if (type) params.set("type", type);
    if (accountId) params.set("accountId", accountId);
    if (categoryId) params.set("categoryId", categoryId);
    if (q.trim()) params.set("q", q.trim());
    params.set("limit", String(limit));
    const [tx, meta] = await Promise.all([
      api<{ transactions: TxRow[]; hasMore: boolean }>(`/api/transactions?${params}`),
      api<{ accounts: AccountOption[]; categories: CategoryOption[] }>("/api/lookups"),
    ]);
    return { ...tx, accounts: meta.accounts, categories: meta.categories };
  }, [allTime, month, type, accountId, categoryId, q, limit]);

  const { data, error, loading } = useLoader(load, [filterKey, limit]);

  const subtotal = useMemo(() => {
    const rows = data?.transactions ?? [];
    return rows.reduce(
      (acc, r) => {
        if (r.type === "income") acc.income += r.amount;
        if (r.type === "expense") acc.expense += r.amount;
        return acc;
      },
      { income: 0, expense: 0 },
    );
  }, [data]);

  const range = allTime ? { from: "2000-01-01", to: "2099-12-31" } : monthRange(month);
  const exportHref = `/api/reports/export?from=${range.from}&to=${range.to}`;

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(row: TxRow) {
    setEditing(row);
    setFormOpen(true);
  }

  const activeFilters = [type, accountId, categoryId].filter(Boolean).length;
  function clearFilters() {
    setType("");
    setAccountId("");
    setCategoryId("");
    setQ("");
    setLimit(PAGE_SIZE);
  }

  const activeCategories =(data?.categories ?? []).filter((c) => !type || c.kind === type || type === "transfer");

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Transactions"
        subtitle="Every income, expense and transfer, newest first."
        action={
          <div className="flex flex-wrap gap-2">
            <a href={exportHref} className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-2">
              <Download className="h-4 w-4" /> Export CSV
            </a>
            <Button onClick={openNew}>Add transaction</Button>
          </div>
        }
      />

      <Card className="grid gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-3">
          {allTime ? (
            <Button variant="secondary" onClick={() => setAllTime(false)} className="min-h-11">
              Back to monthly view
            </Button>
          ) : (
            <>
              <MonthSwitcher month={month} onChange={setMonth} />
              <Button variant="ghost" onClick={() => setAllTime(true)} className="min-h-11 text-brand">
                Show all time
              </Button>
            </>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex gap-2 sm:col-span-2 lg:col-span-1">
            <label className="relative block min-w-0 flex-1">
              <span className="sr-only">Search notes</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" />
              <Input value={q} onChange={(e) => { setQ(e.target.value); setLimit(PAGE_SIZE); }} placeholder="Search notes" className="pl-10" />
            </label>
            {/* Phones only: the three dropdowns fold away so the list starts on the first screen. */}
            <button
              type="button"
              onClick={() => setFiltersOpen((o) => !o)}
              aria-expanded={filtersOpen}
              aria-controls="tx-filters"
              className="glass-btn inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-2xl px-3.5 text-sm font-semibold text-ink sm:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters
              {activeFilters > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1 text-xs font-bold text-white">{activeFilters}</span>
              )}
            </button>
          </div>
          <div id="tx-filters" className={`${filtersOpen ? "grid" : "hidden"} gap-3 sm:contents`}>
          <Select aria-label="Filter by type" value={type} onChange={(e) => { setType(e.target.value); setCategoryId(""); setLimit(PAGE_SIZE); }}>
            <option value="">All types</option>
            <option value="expense">Expenses</option>
            <option value="income">Income</option>
            <option value="transfer">Transfers</option>
          </Select>
          <Select aria-label="Filter by account" value={accountId} onChange={(e) => { setAccountId(e.target.value); setLimit(PAGE_SIZE); }}>
            <option value="">All accounts</option>
            {(data?.accounts ?? []).map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
          <Select aria-label="Filter by category" value={categoryId} disabled={type === "transfer"} onChange={(e) => { setCategoryId(e.target.value); setLimit(PAGE_SIZE); }}>
            <option value="">All categories</option>
            {activeCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          </div>
        </div>
      </Card>

      {loading && !data ? (
        <Spinner label="Loading transactions" />
      ) : error ? (
        <Alert>{error}</Alert>
      ) : !data || data.transactions.length === 0 ? (
        <EmptyState
          title="No transactions match"
          body={activeFilters > 0 || q.trim() ? "Nothing matches these filters this month. Clear them or try another month." : "Nothing recorded this month yet. Add your first entry."}
          action={activeFilters > 0 || q.trim() ? <Button variant="secondary" onClick={clearFilters}>Clear filters</Button> : <Button onClick={openNew}>Add transaction</Button>}
        />
      ) : (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            Showing {data.transactions.length} · In {formatMoney(subtotal.income, currency)} · Out {formatMoney(subtotal.expense, currency)}
          </p>
          <TransactionList rows={data.transactions} currency={currency} onSelect={openEdit} />
          {data.hasMore && (
            <div className="flex justify-center">
              <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}

      <TransactionForm open={formOpen} onClose={() => setFormOpen(false)} currency={currency} editing={editing} />
    </div>
  );
}
