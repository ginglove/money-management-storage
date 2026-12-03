"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, Input, Modal, Spinner } from "./ui";
import { DataTable, type DataColumn } from "./data-table";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { formatMoney } from "@/lib/money";
import type { AccountRow } from "@/lib/types";
import type { ValuedHolding } from "@/lib/portfolio";

export type Valuation = {
  currency: string;
  cashBalance: number;
  marketValue: number;
  costBasis: number;
  totalAsset: number | null;
  unpriced: string[];
  /** Oldest closing-price date among the held tickers (YYYY-MM-DD), or null when none are saved. */
  pricesAsOf: string | null;
  holdings: ValuedHolding[];
};

/** Money in VND, the market currency. Holdings are always shown in dong, whatever the wallet currency. */
const vnd = (amount: number) => formatMoney(amount, "VND");

/** Closing prices belong to a trading day, so the label shows the date only. */
function dayLabel(day: string) {
  return new Date(`${day}T00:00:00`).toLocaleDateString([], { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function StockPortfolio({
  account,
  onValuation,
}: {
  account: AccountRow;
  /** Reports the wallet's total asset (or null) so the page can roll it into net worth. */
  onValuation?: (accountId: string, totalAsset: number | null) => void;
}) {
  const [valuation, setValuation] = useState<Valuation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ValuedHolding | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await api<Valuation>(`/api/accounts/${account.id}/valuation`);
      setValuation(data);
      setError(null);
      onValuation?.(account.id, data.totalAsset);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [account.id, onValuation]);

  useEffect(() => {
    load();
  }, [load]);

  function openNew() {
    setEditing(null);
    setActionError(null);
    setFormOpen(true);
  }
  function openEdit(h: ValuedHolding) {
    setEditing(h);
    setActionError(null);
    setFormOpen(true);
  }

  async function remove(h: ValuedHolding) {
    if (!window.confirm(`Remove ${h.symbol} from this portfolio? This cannot be undone.`)) return;
    setActionError(null);
    try {
      await api(`/api/accounts/${account.id}/holdings/${h.id}`, { method: "DELETE" });
      await load();
      notifyDataChanged({ title: "Holding removed" });
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  const columns: DataColumn<ValuedHolding>[] = [
    { key: "symbol", header: "Ticker", mobile: "title", cell: (h) => <span className="font-semibold">{h.symbol}</span> },
    {
      key: "shares",
      header: "Shares",
      mobile: "meta",
      align: "right",
      cell: (h) => <span>{h.quantity.toLocaleString("vi-VN")}</span>,
    },
    {
      key: "avgCost",
      header: "Avg cost",
      mobile: "hidden",
      align: "right",
      hideBelow: "lg",
      cell: (h) => <span>{vnd(h.avgCost)}</span>,
    },
    {
      key: "price",
      header: "Price",
      mobile: "meta",
      align: "right",
      cell: (h) =>
        h.price === null ? (
          <span className="text-muted" aria-label={`No live price for ${h.symbol}`}>
            No price
          </span>
        ) : (
          <span>{vnd(h.price)}</span>
        ),
    },
    {
      key: "value",
      header: "Market value",
      mobile: "amount",
      align: "right",
      cell: (h) => (h.marketValue === null ? <span className="text-muted">—</span> : <span>{vnd(h.marketValue)}</span>),
    },
    {
      key: "gain",
      header: "Gain / loss",
      mobile: "hidden",
      align: "right",
      hideBelow: "lg",
      cell: (h) => {
        if (h.gain === null) return <span className="text-muted">—</span>;
        const sign = h.gain > 0 ? "+" : "";
        return <span className={h.gain < 0 ? "text-spend" : "text-income"}>{`${sign}${vnd(h.gain)}`}</span>;
      },
    },
    {
      key: "actions",
      header: "",
      mobile: "action",
      align: "right",
      cell: (h) => (
        <div className="flex justify-end gap-1">
          <button
            type="button"
            aria-label={`Edit ${h.symbol}`}
            title={`Edit ${h.symbol}`}
            onClick={() => openEdit(h)}
            className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Remove ${h.symbol}`}
            title={`Remove ${h.symbol}`}
            onClick={() => remove(h)}
            className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-spend"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ),
    },
  ];

  const showTotal = valuation?.totalAsset !== null && valuation?.totalAsset !== undefined;
  const gainKnown = valuation ? valuation.unpriced.length === 0 : false;
  const gain = valuation ? valuation.marketValue - valuation.costBasis : 0;

  return (
    <Card className="grid gap-5 p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[10rem] flex-1">
          <h2 className="truncate text-lg font-semibold">{account.name}</h2>
          <p className="text-xs text-muted">
            {valuation?.pricesAsOf
              ? `Closing prices as of ${dayLabel(valuation.pricesAsOf)}`
              : "No closing prices saved yet for these tickers"}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={load}
            disabled={refreshing}
            aria-label={`Refresh prices for ${account.name}`}
            title="Refresh prices"
            className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          </button>
          <Button onClick={openNew} className="min-h-11">
            <Plus className="h-4 w-4" /> Add ticker
          </Button>
        </div>
      </div>

      {loading && !valuation && <Spinner label="Loading portfolio" />}
      {error && <Alert>{error}</Alert>}
      {actionError && <Alert>{actionError}</Alert>}

      {valuation && (
        <>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Summary label="Total asset" value={showTotal ? vnd(valuation.totalAsset ?? 0) : "—"} strong />
            <Summary label="Shares value" value={vnd(valuation.marketValue)} />
            <Summary label="Cash in wallet" value={formatMoney(valuation.cashBalance, valuation.currency)} />
            {/* Gain only means something when every holding is priced; otherwise it would compare against a zero market value. */}
            <Summary
              label="Gain / loss"
              value={gainKnown ? `${gain >= 0 ? "+" : ""}${vnd(gain)}` : "—"}
              tone={gainKnown ? (gain < 0 ? "spend" : "income") : undefined}
            />
          </dl>

          {!showTotal && (
            <p className="text-xs text-muted">
              Total asset is shown only when the wallet is in VND, because share prices are in dong.
            </p>
          )}

          {valuation.unpriced.length > 0 && (
            <Alert>
              No closing price saved for {valuation.unpriced.join(", ")}. {valuation.unpriced.length === 1 ? "It is" : "They are"} left
              out of the total until the price update runs.
            </Alert>
          )}

          {valuation.holdings.length === 0 ? (
            <EmptyState
              title="No shares yet"
              body="Add a ticker and how many shares you hold. Prices update from VNDirect."
              action={<Button onClick={openNew}>Add ticker</Button>}
            />
          ) : (
            <DataTable caption={`Holdings in ${account.name}`} columns={columns} rows={valuation.holdings} rowKey={(h) => h.id} bare />
          )}
        </>
      )}

      <HoldingForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        accountId={account.id}
        editing={editing}
        onSaved={async () => {
          setFormOpen(false);
          await load();
          notifyDataChanged({ title: editing ? "Holding updated" : "Holding added" });
        }}
      />
    </Card>
  );
}

function Summary({ label, value, strong = false, tone }: { label: string; value: string; strong?: boolean; tone?: "spend" | "income" }) {
  return (
    <div className="glass-field rounded-2xl p-3">
      <dt className="text-xs text-muted">{label}</dt>
      <dd
        className={`display-num num mt-1 truncate font-semibold ${strong ? "text-xl" : "text-base"} ${
          tone === "spend" ? "text-spend" : tone === "income" ? "text-income" : ""
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function HoldingForm({
  open,
  onClose,
  accountId,
  editing,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  accountId: string;
  editing: ValuedHolding | null;
  onSaved: () => void | Promise<void>;
}) {
  const [symbol, setSymbol] = useState("");
  const [quantity, setQuantity] = useState("");
  const [avgCost, setAvgCost] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSymbol(editing?.symbol ?? "");
    setQuantity(editing ? String(editing.quantity) : "");
    setAvgCost(editing ? String(editing.avgCost) : "");
  }, [open, editing]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = { symbol: symbol.trim().toUpperCase(), quantity: Number(quantity), avgCost: Number(avgCost) };
    if (!editing && !/^[A-Z]{3,4}$/.test(body.symbol)) {
      setError("Enter a 3 or 4 letter ticker, like VNM");
      return;
    }
    if (!Number.isInteger(body.quantity) || body.quantity < 1) {
      setError("Shares must be a whole number of at least 1");
      return;
    }
    if (!Number.isInteger(body.avgCost) || body.avgCost < 1) {
      setError("Average cost must be a whole number of dong");
      return;
    }
    setSaving(true);
    try {
      if (editing) {
        await api(`/api/accounts/${accountId}/holdings/${editing.id}`, {
          method: "PATCH",
          body: { quantity: body.quantity, avgCost: body.avgCost },
        });
      } else {
        await api(`/api/accounts/${accountId}/holdings`, { method: "POST", body });
      }
      await onSaved();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? `Edit ${editing.symbol}` : "Add ticker"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Ticker" htmlFor="hold-symbol" hint="Listed code on HOSE, HNX or UPCoM, like VNM or FPT">
          <Input
            id="hold-symbol"
            value={symbol}
            onChange={(e) => setSymbol(e.target.value.toUpperCase())}
            maxLength={4}
            autoCapitalize="characters"
            autoComplete="off"
            disabled={!!editing}
            placeholder="VNM"
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Shares" htmlFor="hold-qty">
            <Input id="hold-qty" type="number" inputMode="numeric" min={1} step={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </Field>
          <Field label="Average cost per share (VND)" htmlFor="hold-cost" hint="What you paid per share, in dong">
            <Input id="hold-cost" type="number" inputMode="numeric" min={1} step={1} value={avgCost} onChange={(e) => setAvgCost(e.target.value)} />
          </Field>
        </div>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save shares" : "Add ticker"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
