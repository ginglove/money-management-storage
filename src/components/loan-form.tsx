"use client";

import { useEffect, useId, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { addDays, todayString } from "@/lib/dates";
import { DEFAULT_REMIND_DAYS, type LoanRow } from "@/lib/loans";
import { formatMoney, fromMinor, toMinor } from "@/lib/money";
import { DatePicker } from "./date-picker";
import { Alert, Button, Field, Input, Modal, Select, Textarea } from "./ui";

type WalletOption = { id: string; name: string; type: string; archived: boolean; balance: number };

const REMIND_CHOICES = [
  { days: 0, label: "On the day" },
  { days: 1, label: "1 day before" },
  { days: 3, label: "3 days before" },
  { days: 7, label: "1 week before" },
];

const DUE_SHORTCUTS = [
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
  { label: "1 month", days: 30 },
];

const CHIP = "glass-key min-h-11 rounded-full px-3.5 text-sm font-semibold text-ink aria-checked:font-extrabold aria-checked:ring-2 aria-checked:ring-brand";

/** Create or edit a loan: who borrowed it, how much, when it is due and how early to be reminded. */
export function LoanForm({
  open,
  onClose,
  currency,
  editing,
  borrowers,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  editing?: LoanRow | null;
  /** Names already used, offered as suggestions so one person is always spelled the same way. */
  borrowers: string[];
}) {
  const listId = useId();
  const [borrower, setBorrower] = useState("");
  const [contact, setContact] = useState("");
  const [amount, setAmount] = useState("");
  const [lentOn, setLentOn] = useState(todayString());
  const [dueOn, setDueOn] = useState("");
  const [remindDays, setRemindDays] = useState(DEFAULT_REMIND_DAYS);
  const [note, setNote] = useState("");
  // null until the user chooses: the wallet then defaults to the richest one (new loan) or the loan's own wallet (edit).
  const [pickedWallet, setPickedWallet] = useState<string | null>(null);
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBorrower(editing?.borrower ?? "");
    setContact(editing?.contact ?? "");
    setAmount(editing ? String(fromMinor(editing.amount, currency)) : "");
    setLentOn(editing?.lentOn ?? todayString());
    setDueOn(editing?.dueOn ?? "");
    setRemindDays(editing?.remindDaysBefore ?? DEFAULT_REMIND_DAYS);
    setNote(editing?.note ?? "");
    setPickedWallet(null);
    api<{ accounts: WalletOption[] }>("/api/lookups")
      // Stock wallets are valued from their holdings, so a loan cannot come out of one.
      .then((lookup) => setWallets(lookup.accounts.filter((a) => !a.archived && a.type !== "stock")))
      .catch((err: unknown) => setError(errorMessage(err)));
  }, [open, editing, currency]);

  // Lookups arrive richest first, so the default is the wallet most likely to hold the money.
  const walletId = pickedWallet ?? (editing ? (editing.accountId ?? "") : (wallets[0]?.id ?? ""));
  const wallet = wallets.find((w) => w.id === walletId);

  const walletHint = !walletId
    ? editing?.accountId
      ? "The Loan expense is removed and the money goes back to the wallet."
      : "No expense is recorded. Pick a wallet to lower its balance."
    : editing?.accountId === walletId
      ? "The Loan expense in this wallet follows any change you make here."
      : `Records a "Loan" expense of ${amount && Number(amount) > 0 ? formatMoney(toMinor(Number(amount.replace(",", ".")) || 0, currency), currency) : "this amount"} in ${wallet?.name ?? "this wallet"}, so its balance goes down.`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const major = Number(amount.replace(",", "."));
    if (!borrower.trim()) return setError("Enter who borrowed the money");
    if (!Number.isFinite(major) || major <= 0) return setError("Enter an amount greater than zero");
    const minor = toMinor(major, currency);
    if (editing && minor < editing.repaidAmount) {
      return setError(`${borrower.trim()} has already paid back ${formatMoney(editing.repaidAmount, currency)}. The loan cannot be smaller than that.`);
    }
    if (dueOn && dueOn < lentOn) return setError("The due date cannot be before the day you lent it");

    setSaving(true);
    try {
      const body = {
        ...(editing ? (walletId !== (editing.accountId ?? "") ? { accountId: walletId || null } : {}) : { accountId: walletId || null }),
        borrower: borrower.trim(),
        contact: contact.trim(),
        amount: minor,
        lentOn,
        dueOn: dueOn || null,
        remindDaysBefore: remindDays,
        note: note.trim(),
      };
      if (editing) {
        await api(`/api/loans/${editing.id}`, { method: "PATCH", body });
      } else {
        await api("/api/loans", { method: "POST", body });
      }
      notifyDataChanged({
        title: editing ? "Loan updated" : "Loan saved",
        detail: `${formatMoney(minor, currency)} · ${body.borrower}${wallet && walletId ? ` · from ${wallet.name}` : ""}${body.dueOn ? ` · due ${body.dueOn}` : ""}`,
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit loan" : "Lend money"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Who borrowed it" htmlFor="loan-borrower">
          <Input
            id="loan-borrower"
            value={borrower}
            onChange={(e) => setBorrower(e.target.value)}
            maxLength={60}
            required
            autoComplete="off"
            list={listId}
            placeholder="e.g. Minh"
          />
          <datalist id={listId}>
            {borrowers.map((b) => (
              <option key={b} value={b} />
            ))}
          </datalist>
        </Field>

        <Field label="Phone or messenger" htmlFor="loan-contact" hint="Optional. Handy when it is time to ask.">
          <Input id="loan-contact" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={60} autoComplete="off" placeholder="e.g. 0901 234 567 or Zalo name" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Amount (${currency})`} htmlFor="loan-amount">
            <Input id="loan-amount" type="number" step="any" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </Field>
          <Field label="Lent on" htmlFor="loan-lent">
            <DatePicker id="loan-lent" label="Lent on" value={lentOn} onChange={setLentOn} className="glass-field w-full justify-start rounded-2xl text-[15px]" />
          </Field>
        </div>

        <Field label="Take it from" htmlFor="loan-wallet" hint={walletHint}>
          <Select id="loan-wallet" value={walletId} onChange={(e) => setPickedWallet(e.target.value)}>
            <option value="">Not from a wallet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} · {formatMoney(w.balance, currency)}
              </option>
            ))}
          </Select>
        </Field>

        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Promised back by</legend>
          <div role="radiogroup" aria-label="Promised back by" className="flex flex-wrap gap-2">
            <button type="button" role="radio" aria-checked={dueOn === ""} onClick={() => setDueOn("")} className={CHIP}>
              No date
            </button>
            {DUE_SHORTCUTS.map((s) => {
              const date = addDays(todayString(), s.days);
              return (
                <button key={s.days} type="button" role="radio" aria-checked={dueOn === date} onClick={() => setDueOn(date)} className={CHIP}>
                  In {s.label}
                </button>
              );
            })}
          </div>
          <DatePicker
            id="loan-due"
            label="Promised back by"
            value={dueOn || addDays(todayString(), 7)}
            onChange={setDueOn}
            display={dueOn ? undefined : "Pick another date"}
            className="glass-field w-full justify-start rounded-2xl text-[15px]"
          />
        </fieldset>

        <fieldset className="grid gap-2" disabled={!dueOn}>
          <legend className="text-sm font-medium">Remind me</legend>
          <div role="radiogroup" aria-label="Remind me" className="flex flex-wrap gap-2">
            {REMIND_CHOICES.map((c) => (
              <button
                key={c.days}
                type="button"
                role="radio"
                aria-checked={remindDays === c.days}
                disabled={!dueOn}
                onClick={() => setRemindDays(c.days)}
                className={`${CHIP} disabled:opacity-50`}
              >
                {c.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted">{dueOn ? "You see it on your Overview and on the Loans tab, and it stays until it is paid." : "Choose a date above to get a reminder."}</p>
        </fieldset>

        <Field label="Note" htmlFor="loan-note" hint="Optional">
          <Textarea id="loan-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={2} placeholder="What it was for" />
        </Field>

        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : "Save loan"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
