"use client";

import { useCallback, useMemo, useState } from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from "@/components/ui";
import { AccountForm } from "@/components/account-form";
import { BankBadge } from "@/components/bank-badge";
import { StockPortfolio } from "@/components/stock-portfolio";
import { getIcon } from "@/components/icons";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged, useLoader } from "@/lib/data-events";
import { ACCOUNT_TYPE_LABELS } from "@/lib/defaults";
import { formatMoney } from "@/lib/money";
import type { AccountRow } from "@/lib/types";
import { useAuthCurrency } from "@/lib/use-currency";

export default function AccountsPage() {
  const currency = useAuthCurrency();
  const load = useCallback(() => api<{ accounts: AccountRow[] }>("/api/accounts"), []);
  const { data, error, loading } = useLoader(load);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AccountRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  // Live total asset per stock wallet, reported by each StockPortfolio (null when not in VND).
  const [stockTotals, setStockTotals] = useState<Record<string, number | null>>({});
  const reportStockTotal = useCallback((accountId: string, totalAsset: number | null) => {
    setStockTotals((prev) => (prev[accountId] === totalAsset ? prev : { ...prev, [accountId]: totalAsset }));
  }, []);

  const { active, archived, total } = useMemo(() => {
    const all = data?.accounts ?? [];
    const act = all.filter((a) => !a.archived);
    return {
      active: act,
      archived: all.filter((a) => a.archived),
      // A stock wallet's valued total already includes its cash, so it replaces the balance rather than adding to it.
      total: act.reduce((s, a) => {
        const valued = a.type === "stock" ? stockTotals[a.id] : undefined;
        return s + (valued ?? a.balance);
      }, 0),
    };
  }, [data, stockTotals]);

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }
  function openEdit(a: AccountRow) {
    setEditing(a);
    setFormOpen(true);
  }

  async function toggleArchive(a: AccountRow) {
    setActionError(null);
    try {
      await api(`/api/accounts/${a.id}`, { method: "PATCH", body: { archived: !a.archived } });
      notifyDataChanged({ title: a.archived ? "Wallet restored" : "Wallet archived", detail: a.name });
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  async function remove(a: AccountRow) {
    if (!window.confirm(`Delete "${a.name}" and every transaction in it? This cannot be undone.`)) return;
    setActionError(null);
    try {
      await api(`/api/accounts/${a.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Wallet deleted", detail: a.name });
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (loading && !data) return <Spinner label="Loading accounts" />;
  if (error) return <Alert>{error}</Alert>;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Accounts"
        subtitle={`Net worth across active accounts: ${formatMoney(total, currency)}`}
        action={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> New account
          </Button>
        }
      />
      {actionError && <Alert>{actionError}</Alert>}

      {active.length === 0 ? (
        <EmptyState title="No accounts" body="Add the wallets, bank accounts and cards you use." action={<Button onClick={openNew}>Add account</Button>} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {active.map((a) => (
            <AccountCard key={a.id} account={a} currency={currency} onEdit={() => openEdit(a)} onArchive={() => toggleArchive(a)} onDelete={() => remove(a)} />
          ))}
        </ul>
      )}

      {active
        .filter((a) => a.type === "stock")
        .map((a) => (
          <StockPortfolio key={a.id} account={a} onValuation={reportStockTotal} />
        ))}

      {archived.length > 0 && (
        <section aria-labelledby="archived-heading" className="grid gap-3">
          <h2 id="archived-heading" className="text-sm font-semibold text-muted">
            Archived
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {archived.map((a) => (
              <AccountCard key={a.id} account={a} currency={currency} onEdit={() => openEdit(a)} onArchive={() => toggleArchive(a)} onDelete={() => remove(a)} />
            ))}
          </ul>
        </section>
      )}

      <AccountForm open={formOpen} onClose={() => setFormOpen(false)} currency={currency} editing={editing} />
    </div>
  );
}

function AccountCard({
  account,
  currency,
  onEdit,
  onArchive,
  onDelete,
}: {
  account: AccountRow;
  currency: string;
  onEdit: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const Icon = getIcon(account.icon);
  return (
    <li>
      <Card className={`relative overflow-hidden p-5 ${account.archived ? "opacity-70" : ""}`}>
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: account.color }} aria-hidden="true" />
        <div className="flex items-start justify-between gap-3">
          <BankBadge
            name={account.name}
            color={account.color}
            size={44}
            fallback={
              <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ backgroundColor: `${account.color}22`, color: account.color }}>
                <Icon className="h-5 w-5" />
              </span>
            }
          />
          <div className="flex gap-1">
            <IconAction label={`Edit ${account.name}`} onClick={onEdit}>
              <Pencil className="h-4 w-4" />
            </IconAction>
            <IconAction label={account.archived ? `Restore ${account.name}` : `Archive ${account.name}`} onClick={onArchive}>
              {account.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </IconAction>
            <IconAction label={`Delete ${account.name}`} onClick={onDelete} danger>
              <Trash2 className="h-4 w-4" />
            </IconAction>
          </div>
        </div>
        <p className="mt-4 font-semibold">{account.name}</p>
        <p className="text-xs text-muted">{ACCOUNT_TYPE_LABELS[account.type]}</p>
        <p className={`display-num mt-3 text-2xl font-semibold ${account.balance < 0 ? "text-spend" : ""}`}>
          {formatMoney(account.balance, currency)}
        </p>
      </Card>
    </li>
  );
}

function IconAction({ label, onClick, children, danger = false }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className={`grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 ${danger ? "hover:text-spend" : "hover:text-ink"}`}
    >
      {children}
    </button>
  );
}
