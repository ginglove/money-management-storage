"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { fromMinor, toMinor } from "@/lib/money";
import { todayString } from "@/lib/dates";
import { Alert, Button, Field, Input, Modal, Select, Textarea } from "./ui";
import { CategoryIcon } from "./icons";

type TxType = "income" | "expense" | "transfer";

export type AccountOption = { id: string; name: string; archived: boolean };
export type CategoryOption = { id: string; name: string; kind: "income" | "expense"; color: string; icon: string };

export type EditableTransaction = {
  id: string;
  type: TxType;
  amount: number;
  note: string;
  occurredOn: string;
  accountId: string;
  toAccountId: string | null;
  categoryId: string | null;
};

const TYPE_STYLES: Record<TxType, string> = {
  income: "data-[active=true]:bg-mint data-[active=true]:text-white",
  expense: "data-[active=true]:bg-coral data-[active=true]:text-white",
  transfer: "data-[active=true]:bg-sky data-[active=true]:text-white",
};

export function TransactionForm({
  open,
  onClose,
  currency,
  editing,
  defaultType = "expense",
  onDeleted,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  editing?: EditableTransaction | null;
  defaultType?: TxType;
  onDeleted?: () => void;
}) {
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [type, setType] = useState<TxType>(defaultType);
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [occurredOn, setOccurredOn] = useState(todayString());
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Load lookup data and reset the form each time the dialog opens.
  useEffect(() => {
    if (!open) return;
    setError(null);
    Promise.all([
      api<{ accounts: AccountOption[] }>("/api/accounts"),
      api<{ categories: CategoryOption[] }>("/api/categories"),
    ])
      .then(([a, c]) => {
        const active = a.accounts.filter((x) => !x.archived);
        setAccounts(active);
        setCategories(c.categories);
        if (editing) {
          setType(editing.type);
          setAmount(String(fromMinor(editing.amount, currency)));
          setAccountId(editing.accountId);
          setToAccountId(editing.toAccountId ?? "");
          setCategoryId(editing.categoryId ?? "");
          setOccurredOn(editing.occurredOn);
          setNote(editing.note);
        } else {
          setType(defaultType);
          setAmount("");
          setAccountId(active[0]?.id ?? "");
          setToAccountId(active[1]?.id ?? "");
          setCategoryId("");
          setOccurredOn(todayString());
          setNote("");
        }
      })
      .catch((err: unknown) => setError(errorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  const kind = type === "income" ? "income" : "expense";
  const visibleCategories = categories.filter((c) => c.kind === kind);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const major = Number(amount.replace(",", "."));
    if (!Number.isFinite(major) || major <= 0) {
      setError("Enter an amount greater than zero");
      return;
    }
    const minor = toMinor(major, currency);
    if (type === "transfer" && (!toAccountId || toAccountId === accountId)) {
      setError("Choose two different accounts for a transfer");
      return;
    }

    const fields =
      type === "transfer"
        ? { amount: minor, note, occurredOn, accountId, toAccountId }
        : { amount: minor, note, occurredOn, accountId, categoryId: categoryId || null };

    setSaving(true);
    try {
      if (editing) {
        // The transaction type cannot change after creation, so it is not sent on update.
        await api(`/api/transactions/${editing.id}`, { method: "PATCH", body: fields });
      } else {
        await api("/api/transactions", { method: "POST", body: { type, ...fields } });
      }
      notifyDataChanged();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!editing || !window.confirm("Delete this transaction? This cannot be undone.")) return;
    setSaving(true);
    try {
      await api(`/api/transactions/${editing.id}`, { method: "DELETE" });
      notifyDataChanged();
      onDeleted?.();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit transaction" : "New transaction"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <div role="radiogroup" aria-label="Transaction type" className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-2 p-1">
          {(["expense", "income", "transfer"] as TxType[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={type === t}
              data-active={type === t}
              disabled={Boolean(editing)}
              onClick={() => setType(t)}
              className={`min-h-10 rounded-xl text-sm font-semibold capitalize transition disabled:opacity-60 ${TYPE_STYLES[t]} ${type === t ? "" : "text-muted hover:text-ink"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <Field label={`Amount (${currency})`} htmlFor="tx-amount">
          <Input
            id="tx-amount"
            type="number"
            inputMode="decimal"
            step="any"
            min="0"
            placeholder="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="display-num text-2xl"
            required
          />
        </Field>

        {type !== "transfer" && (
          <Field label="Category" htmlFor="tx-category">
            <Select id="tx-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              <option value="">No category</option>
              {visibleCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={type === "transfer" ? "From account" : "Account"} htmlFor="tx-account">
            <Select id="tx-account" value={accountId} onChange={(e) => setAccountId(e.target.value)} required>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          {type === "transfer" ? (
            <Field label="To account" htmlFor="tx-to-account">
              <Select id="tx-to-account" value={toAccountId} onChange={(e) => setToAccountId(e.target.value)} required>
                <option value="">Choose…</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id} disabled={a.id === accountId}>
                    {a.name}
                  </option>
                ))}
              </Select>
            </Field>
          ) : (
            <Field label="Date" htmlFor="tx-date">
              <Input id="tx-date" type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required />
            </Field>
          )}
        </div>

        {type === "transfer" && (
          <Field label="Date" htmlFor="tx-date-transfer">
            <Input id="tx-date-transfer" type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} required />
          </Field>
        )}

        <Field label="Note" htmlFor="tx-note" hint="Optional, up to 500 characters">
          <Textarea id="tx-note" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was it for?" />
        </Field>

        {type !== "transfer" && categoryId && (
          <div className="flex items-center gap-2 text-sm text-muted">
            <CategoryIcon
              name={categories.find((c) => c.id === categoryId)?.icon ?? "tag"}
              color={categories.find((c) => c.id === categoryId)?.color ?? "#64748b"}
              className="h-7 w-7 rounded-xl"
            />
            Saved under {categories.find((c) => c.id === categoryId)?.name}
          </div>
        )}

        {error && <Alert>{error}</Alert>}

        <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          {editing ? (
            <Button type="button" variant="ghost" onClick={remove} disabled={saving} className="text-coral">
              Delete
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || accounts.length === 0}>
              {saving ? "Saving…" : editing ? "Save changes" : "Add transaction"}
            </Button>
          </div>
        </div>
        {accounts.length === 0 && open && (
          <p className="text-xs text-muted">Create an account first to record transactions.</p>
        )}
      </form>
    </Modal>
  );
}
