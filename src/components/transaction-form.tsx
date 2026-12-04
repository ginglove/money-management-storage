"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowUpDown, Check, ChevronDown, Trash2, X } from "lucide-react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { currencyDecimals, formatMoney, fromMinor, toMinor } from "@/lib/money";
import { addDays, todayString } from "@/lib/dates";
import { applyKey, formatTyped, parseTyped, type KeypadKey } from "@/lib/keypad";
import { BankBadge } from "./bank-badge";
import { DatePicker, formatDay } from "./date-picker";
import { getIcon } from "./icons";
import { OptionSheet, type SheetOption } from "./option-sheet";

type TxType = "income" | "expense" | "transfer";
/** What the sheet is recording: a transaction, or money lent to someone (saved as a loan with its wallet expense). */
type Mode = TxType | "lend";

export type AccountOption = { id: string; name: string; archived: boolean; type?: string; color?: string; icon?: string; balance?: number };
export type CategoryOption = { id: string; name: string; kind: "income" | "expense"; color: string; icon: string; uses?: number };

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

const TYPE_META: Record<Mode, { label: string; text: string }> = {
  expense: { label: "Expense", text: "text-spend" },
  income: { label: "Income", text: "text-income" },
  transfer: { label: "Transfer", text: "text-transfer" },
  lend: { label: "Lend", text: "text-brand" },
};

const DUE_CHOICES = [
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
  { label: "1 month", days: 30 },
];

const CHIP = "glass-key min-h-11 shrink-0 rounded-full px-3.5 text-sm font-semibold text-ink aria-checked:font-extrabold aria-checked:ring-2 aria-checked:ring-brand";

const KEYS: (KeypadKey | "")[][] = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["", "0", "back"],
];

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
  const [type, setType] = useState<Mode>(defaultType);
  const [digits, setDigits] = useState("");
  const [accountId, setAccountId] = useState("");
  const [toAccountId, setToAccountId] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [occurredOn, setOccurredOn] = useState(todayString());
  const [note, setNote] = useState("");
  // Lend only: who borrowed it, when they promised to pay back, and names used before (offered as suggestions).
  const [borrower, setBorrower] = useState("");
  const [dueOn, setDueOn] = useState("");
  const [knownBorrowers, setKnownBorrowers] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const decimals = currencyDecimals(currency);
  const locale = currency === "VND" ? "vi-VN" : "en-US";
  const meta = TYPE_META[type];
  const amount = parseTyped(digits);

  // Load wallets and categories, and reset the sheet whenever it opens.
  useEffect(() => {
    if (!open) return;
    setError(null);
    setBorrower("");
    setDueOn("");
    api<{ loans: { borrower: string }[] }>("/api/loans")
      .then((r) => setKnownBorrowers([...new Set(r.loans.map((l) => l.borrower))].sort((a, b) => a.localeCompare(b))))
      .catch(() => setKnownBorrowers([]));
    api<{ accounts: AccountOption[]; categories: CategoryOption[] }>("/api/lookups")
      .then((lookup) => {
        const active = lookup.accounts.filter((a) => !a.archived);
        setAccounts(active);
        setCategories(lookup.categories);
        if (editing) {
          setType(editing.type);
          setDigits(String(fromMinor(editing.amount, currency)));
          setAccountId(editing.accountId);
          setToAccountId(editing.toAccountId ?? "");
          setCategoryId(editing.categoryId);
          setOccurredOn(editing.occurredOn);
          setNote(editing.note);
        } else {
          setType(defaultType);
          setDigits("");
          setAccountId(active[0]?.id ?? "");
          setToAccountId(active[1]?.id ?? "");
          setCategoryId(null);
          setOccurredOn(todayString());
          setNote("");
        }
      })
      .catch((err: unknown) => setError(errorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editing?.id]);

  // Most used first, so the categories people pick every day are under the thumb; ties stay alphabetical.
  const visibleCategories = useMemo(
    () =>
      categories
        .filter((c) => (type === "income" ? c.kind === "income" : c.kind === "expense"))
        .sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0) || a.name.localeCompare(b.name)),
    [categories, type],
  );

  // Keyboard support for desktop: digits, dot, Backspace, Enter to save, Escape to close.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "Escape") onClose();
      else if (/^\d$/.test(e.key)) setDigits((d) => applyKey(d, e.key as KeypadKey, decimals));
      else if (e.key === "." || e.key === ",") setDigits((d) => applyKey(d, ".", decimals));
      else if (e.key === "Backspace") setDigits((d) => applyKey(d, "back", decimals));
      else if (e.key === "Enter") void save();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, decimals, digits, type, accountId, toAccountId, categoryId, occurredOn, note, borrower, dueOn]);

  function press(key: KeypadKey | "") {
    if (!key) return;
    setError(null);
    setDigits((d) => applyKey(d, key, decimals));
  }

  /** First active wallet other than the given one, or "" when there is none. */
  function otherAccount(exceptId: string) {
    return accounts.find((a) => a.id !== exceptId)?.id ?? "";
  }

  // From and To must never match: the To list hides the From wallet, so a stale match leaves To unselectable.
  function pickFrom(id: string) {
    setAccountId(id);
    if (type === "transfer" && toAccountId === id) setToAccountId(otherAccount(id));
  }

  function swapWallets() {
    if (!toAccountId) return;
    setAccountId(toAccountId);
    setToAccountId(accountId);
  }

  async function save() {
    setError(null);
    if (!amount) {
      // Digits typed into the note field are the most common cause: point the user to the keypad.
      setError(/\d/.test(note) ? "Enter the amount with the keypad, not in the note" : "Enter an amount first");
      return;
    }
    if (!accountId) {
      setError("Choose a wallet");
      return;
    }
    if (type === "transfer" && (!toAccountId || toAccountId === accountId)) {
      setError("Choose a different wallet to move money into");
      return;
    }
    if (type === "lend") {
      if (!borrower.trim()) {
        setError("Enter who borrowed the money");
        return;
      }
      setSaving(true);
      try {
        await api("/api/loans", { method: "POST", body: { borrower: borrower.trim(), amount: toMinor(amount, currency), lentOn: occurredOn, dueOn: dueOn || null, note: note.trim(), accountId } });
        const wallet = accounts.find((a) => a.id === accountId)?.name;
        notifyDataChanged({
          title: "Loan saved",
          detail: [formatMoney(toMinor(amount, currency), currency), borrower.trim(), wallet && `from ${wallet}`, dueOn && `due ${dueOn}`].filter(Boolean).join(" · "),
        });
        onClose();
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setSaving(false);
      }
      return;
    }
    const fields =
      type === "transfer"
        ? { amount: toMinor(amount, currency), note, occurredOn, accountId, toAccountId }
        : { amount: toMinor(amount, currency), note, occurredOn, accountId, categoryId };

    setSaving(true);
    try {
      if (editing) await api(`/api/transactions/${editing.id}`, { method: "PATCH", body: fields });
      else await api("/api/transactions", { method: "POST", body: { type, ...fields } });
      notifyDataChanged(savedMessage());
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  /** What the toast says after a save: the kind of entry, then amount, wallet and category. */
  function savedMessage() {
    const money = formatMoney(toMinor(amount ?? 0, currency), currency);
    const wallet = accounts.find((a) => a.id === accountId)?.name;
    const category = categories.find((c) => c.id === categoryId)?.name;
    const parts =
      type === "transfer"
        ? [money, `${wallet ?? "Wallet"} → ${accounts.find((a) => a.id === toAccountId)?.name ?? "Wallet"}`]
        : [money, wallet, category];
    return {
      title: editing ? "Changes saved" : `${meta.label} saved`,
      detail: parts.filter(Boolean).join(" · "),
    };
  }

  async function remove() {
    if (!editing || !window.confirm("Delete this transaction? This cannot be undone.")) return;
    setSaving(true);
    try {
      await api(`/api/transactions/${editing.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Transaction deleted" });
      onDeleted?.();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const selectedCategory = categories.find((c) => c.id === categoryId);
  const amountText = digits === "" ? "0" : formatTyped(digits, locale);
  const dateLabel =
    occurredOn === todayString() ? "Today" : occurredOn === shiftDay(todayString(), -1) ? "Yesterday" : formatDay(occurredOn);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-2.5 sm:items-center sm:p-6" role="presentation">
      <button aria-label="Close" className="absolute inset-0 bg-[rgb(10_18_40/0.24)] backdrop-blur-[6px]" onClick={onClose} tabIndex={-1} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={editing ? "Edit transaction" : "Add transaction"}
        className="sheet-enter glass-elevated glass-sheet relative flex h-[calc(100dvh-1.25rem)] w-full flex-col overflow-x-hidden overflow-y-auto overscroll-contain rounded-[32px] sm:h-auto sm:max-h-[92dvh] sm:max-w-md"
      >
        {/* Header: close, type switch, delete */}
        <div className={`flex shrink-0 items-center gap-2 px-4 pt-4 short:pt-3`}>
          <button onClick={onClose} aria-label="Close" className="glass-key grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink">
            <X className="h-5 w-5" />
          </button>
          <div role="radiogroup" aria-label="Transaction type" className={`glass-field grid flex-1 gap-1 rounded-full p-1 ${editing ? "grid-cols-3" : "grid-cols-4"}`}>
            {/* Lend creates a new loan, so an existing transaction cannot be switched to it. */}
            {(Object.keys(TYPE_META) as Mode[]).filter((t) => !editing || t !== "lend").map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={type === t}
                disabled={Boolean(editing)}
                onClick={() => {
                  setType(t);
                  setCategoryId(null);
                  if (t === "transfer" && (!toAccountId || toAccountId === accountId)) setToAccountId(otherAccount(accountId));
                }}
                className={`lens min-h-11 rounded-full text-[13px] transition disabled:opacity-60 sm:text-sm ${
                  type === t ? `font-extrabold ${TYPE_META[t].text}` : "font-bold text-muted hover:text-ink"
                }`}
              >
                {TYPE_META[t].label}
              </button>
            ))}
          </div>
          {editing ? (
            <button onClick={remove} disabled={saving} aria-label="Delete transaction" className="glass-btn grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-spend">
              <Trash2 className="h-5 w-5" />
            </button>
          ) : null}
        </div>

        {/* Amount */}
        <div className={`shrink-0 px-6 pb-2 pt-3 text-center short:pt-1`} aria-live="polite">
          <p className={`text-sm font-semibold ${meta.text}`}>{currency}</p>
          <p className={`display-num truncate text-5xl font-bold tracking-tight short:text-4xl sm:text-6xl ${digits === "" ? "text-ink/70" : meta.text}`}>
            {amountText}
          </p>
        </div>

        {/* Wallets: one grouped card. A transfer shows From and To with a swap button between them. */}
        <div className="shrink-0 px-4 pb-2">
          <div className="glass-field relative divide-y divide-line/60 rounded-[22px]">
            <WalletRow
              label={type === "transfer" ? "From" : type === "lend" ? "Take it from" : "Wallet"}
              ariaLabel={type === "transfer" ? "From account" : type === "lend" ? "Wallet the loan comes from" : "Wallet"}
              account={accounts.find((a) => a.id === accountId)}
              value={accountId}
              options={accounts}
              currency={currency}
              onChange={pickFrom}
              hasSwap={type === "transfer"}
            />
            {type === "transfer" && (
              <WalletRow
                label="To"
                ariaLabel="To account"
                account={accounts.find((a) => a.id === toAccountId)}
                value={toAccountId}
                options={accounts.filter((a) => a.id !== accountId)}
                currency={currency}
                onChange={setToAccountId}
              />
            )}
            {type === "transfer" && (
              <button
                type="button"
                onClick={swapWallets}
                disabled={!toAccountId}
                aria-label="Swap from and to accounts"
                className="glass-btn absolute right-3 top-1/2 z-10 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full text-brand disabled:opacity-40"
              >
                <ArrowUpDown className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Categories */}
        {type === "lend" ? (
          <div className="min-h-[7.5rem] flex-1 overflow-y-auto px-4 pt-2 short:min-h-[6.5rem]">
            <label className="sr-only" htmlFor="lend-borrower">
              Who borrowed it
            </label>
            <input
              id="lend-borrower"
              value={borrower}
              maxLength={60}
              onChange={(e) => setBorrower(e.target.value)}
              list="lend-borrowers"
              autoComplete="off"
              placeholder="Who borrowed it?"
              className="glass-field min-h-11 w-full rounded-2xl px-4 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-3 focus:ring-brand/30 sm:text-[15px]"
            />
            <datalist id="lend-borrowers">
              {knownBorrowers.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
            <p className="mt-2 mb-1 text-[11px] font-semibold text-muted">Promised back by</p>
            <div role="radiogroup" aria-label="Promised back by" className="-mx-4 flex scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
              <button type="button" role="radio" aria-checked={dueOn === ""} onClick={() => setDueOn("")} className={CHIP}>
                No date
              </button>
              {DUE_CHOICES.map((c) => {
                const date = addDays(todayString(), c.days);
                return (
                  <button key={c.days} type="button" role="radio" aria-checked={dueOn === date} onClick={() => setDueOn(date)} className={CHIP}>
                    In {c.label}
                  </button>
                );
              })}
              <DatePicker
                label="Promised back by"
                value={dueOn || addDays(todayString(), 7)}
                onChange={setDueOn}
                display={dueOn && !DUE_CHOICES.some((c) => addDays(todayString(), c.days) === dueOn) ? formatDay(dueOn) : "Other date"}
                className={`${CHIP.replace("aria-checked:ring-2 ", "")}`}
              />
            </div>
          </div>
        ) : type !== "transfer" ? (
          // min-h keeps the selected tile's frame from being clipped when a short screen squeezes the sheet.
          <div className={`min-h-[7.5rem] flex-1 overflow-y-auto px-4 short:min-h-[6.5rem]`}>
            <p className="sr-only">Category</p>
            {/* One horizontal row: the categories never clip against the keypad, and a peeking tile signals more. */}
            {/* scroll-px-4: snapping aligns a tile to the padded edge, not the raw edge, so the first tile keeps its 16px gutter. */}
            <div className="-mx-4 flex scroll-px-4 snap-x snap-mandatory gap-2 overflow-x-auto px-4 pt-2 pb-3 [scrollbar-width:none]">
              {visibleCategories.map((c) => {
                const selected = categoryId === c.id;
                const Icon = getIcon(c.icon);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategoryId(selected ? null : c.id)}
                    // The selected tile gets a bright glass frame ringed in its own colour (see .cat-tile).
                    style={{ ["--cat" as string]: c.color }}
                    className="cat-tile flex w-[92px] shrink-0 snap-start flex-col items-center gap-1.5 rounded-2xl px-1 pt-1.5 pb-1 text-center transition active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2"
                  >
                    <span
                      className="relative grid h-12 w-12 place-items-center rounded-2xl text-white transition"
                      style={{
                        background: `linear-gradient(145deg, ${c.color}, color-mix(in srgb, ${c.color} 70%, #000))`,
                        boxShadow: `0 8px 16px -8px ${c.color}`,
                      }}
                      aria-hidden="true"
                    >
                      <Icon className="h-[22px] w-[22px]" strokeWidth={2.2} />
                      {/* A check as well as the frame, so the choice never depends on colour alone. */}
                      {selected && (
                        <span className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full border border-white bg-white text-[#1d4ed8] shadow-sm">
                          <Check className="h-3 w-3" strokeWidth={3.2} />
                        </span>
                      )}
                    </span>
                    <span
                      className={`line-clamp-2 min-h-[2.25rem] short:min-h-[1.25rem] w-full text-[11px] leading-tight break-words ${
                        selected ? "font-bold text-ink" : "font-semibold text-muted"
                      }`}
                    >
                      {c.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 items-center justify-center px-8 text-center text-sm text-muted">
            Moves money between your own wallets. Spending stays the same.
          </div>
        )}

        {/* Date and note on one row, so the date stays on screen on a phone */}
        <div className="flex shrink-0 items-center gap-2 px-4 pt-2">
          <DatePicker label={type === "lend" ? "Lent on" : "Date"} value={occurredOn} onChange={setOccurredOn} display={dateLabel} className="glass-key min-h-11 shrink-0 px-3 text-sm font-semibold text-ink" />
          <label className="sr-only" htmlFor="tx-note">
            Note
          </label>
          <input
            id="tx-note"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            placeholder={selectedCategory ? `Note for ${selectedCategory.name}` : "Add a note"}
            className="glass-field min-h-11 min-w-0 flex-1 rounded-2xl px-4 text-base text-ink placeholder:text-muted focus:outline-none focus:ring-3 focus:ring-brand/30 sm:text-[15px]"
          />
        </div>

        {/* Keypad */}
        <div className={`grid shrink-0 grid-cols-3 gap-2 px-4 pt-3 short:pt-2`} role="group" aria-label="Keypad">
          {KEYS.flat().map((key, i) =>
            key === "" ? (
              <button
                key={`k${i}`}
                type="button"
                onClick={() => press("000")}
                aria-label="Add three zeros"
                className={`glass-key min-h-12 short:min-h-10 text-lg font-bold text-ink`}
              >
                000
              </button>
            ) : key === "back" ? (
              <button
                key={`k${i}`}
                type="button"
                onClick={() => press("back")}
                aria-label="Delete last digit"
                className={`glass-key grid min-h-12 short:min-h-10 place-items-center text-ink`}
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            ) : (
              <button
                key={`k${i}`}
                type="button"
                onClick={() => press(key)}
                className={`glass-key display-num min-h-12 short:min-h-10 text-2xl font-semibold text-ink`}
              >
                {key}
              </button>
            ),
          )}
        </div>

        {/* Save */}
        <div className={`shrink-0 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] short:pt-2 short:pb-[max(0.5rem,env(safe-area-inset-bottom))]`}>
          {error && (
            <p role="alert" className="mb-2 rounded-xl bg-danger-bg px-3 py-2 text-center text-sm font-medium text-spend">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving || accounts.length === 0}
            className={`save-btn flex min-h-14 short:min-h-12 w-full items-center justify-center gap-2 text-base font-semibold transition`}
          >
            {saving ? "Saving..." : editing ? "Save changes" : `${type === "lend" ? "Save loan" : `Save ${meta.label.toLowerCase()}`}${amount ? ` · ${formatTyped(digits, locale)} ${currency}` : ""}`}
          </button>
          {accounts.length === 0 && <p className="mt-2 text-center text-xs text-muted">Create a wallet first to record money.</p>}
        </div>
      </div>
    </div>
  );
}

/** Icon for a wallet with no bank logo: the stored icon, or one matching its type when it still has the default. */
const TYPE_ICON: Record<string, string> = { bank: "landmark", credit: "credit-card", savings: "piggy-bank", ewallet: "smartphone", stock: "trending-up" };

function walletIconKey(acc?: AccountOption) {
  if (acc?.icon && acc.icon !== "wallet") return acc.icon;
  return TYPE_ICON[acc?.type ?? ""] ?? acc?.icon ?? "wallet";
}

/**
 * One wallet line in the wallet card. The whole row is a native select (a visible picker on iOS),
 * so it works with VoiceOver and with the system picker wheel.
 */
function WalletRow({
  label,
  ariaLabel,
  account,
  value,
  options,
  currency,
  onChange,
  hasSwap = false,
}: {
  currency: string;
  label: string;
  ariaLabel: string;
  account?: AccountOption;
  value: string;
  options: AccountOption[];
  onChange: (id: string) => void;
  hasSwap?: boolean;
}) {
  const Icon = getIcon(walletIconKey(account));
  const accent = account?.color ?? "var(--brand)";
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const closeList = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);
  const sheetOptions: SheetOption[] = options.map((o) => {
    const OptionIcon = getIcon(walletIconKey(o));
    return {
      value: o.id,
      label: o.name,
      hint: o.balance === undefined ? undefined : formatMoney(o.balance, currency),
      // Fixed column: logos differ in width, and the wallet names must still line up.
      leading: (
        <span className="flex w-[68px] shrink-0 items-center justify-center">
        <BankBadge
          name={o.name}
          color={o.color}
          size={30}
          fallback={
            <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-lg" style={{ backgroundColor: `color-mix(in srgb, ${o.color ?? "var(--brand)"} 18%, transparent)`, color: o.color ?? "var(--brand)" }} aria-hidden="true">
              <OptionIcon className="h-4 w-4" />
            </span>
          }
        />
        </span>
      ),
    };
  });
  return (
    <div className={`relative flex min-h-16 short:min-h-14 items-center gap-3 py-2 pl-4 ${hasSwap ? "pr-16" : "pr-4"}`}>
      <BankBadge
        name={account?.name ?? ""}
        color={account?.color}
        size={34}
        fallback={
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ backgroundColor: `color-mix(in srgb, ${accent} 18%, transparent)`, color: accent }} aria-hidden="true">
            <Icon className="h-4 w-4" />
          </span>
        }
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[11px] font-semibold text-muted">{label}</span>
        <span className="block truncate text-[15px] font-bold">{account?.name ?? "Choose a wallet"}</span>
      </span>
      <ChevronDown className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
      {/* Invisible button over the whole row: opens the glass list instead of the native OS picker. */}
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${ariaLabel}: ${account?.name ?? "none"}`}
        onClick={() => setOpen((o) => !o)}
        className="absolute inset-0 h-full w-full cursor-pointer rounded-[inherit] focus-visible:ring-3 focus-visible:ring-brand/40 focus-visible:outline-none"
      />
      <OptionSheet
        open={open}
        onClose={closeList}
        anchorRef={triggerRef}
        listId={listId}
        title={label}
        options={sheetOptions}
        value={value}
        onSelect={(v) => {
          closeList();
          onChange(v);
        }}
      />
    </div>
  );
}

function shiftDay(date: string, delta: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
