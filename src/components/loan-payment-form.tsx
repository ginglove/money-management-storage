"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { todayString } from "@/lib/dates";
import { outstanding, type LoanRow } from "@/lib/loans";
import { formatMoney, fromMinor, toMinor } from "@/lib/money";
import { DatePicker } from "./date-picker";
import { Alert, Button, Field, Input, Modal, Select } from "./ui";

type WalletOption = { id: string; name: string; type: string; archived: boolean; balance: number };

/** Record money coming back on a loan, and put it in a wallet so the wallet balance goes up. */
export function LoanPaymentForm({
  open,
  onClose,
  currency,
  loan,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  loan: LoanRow | null;
}) {
  const [amount, setAmount] = useState("");
  const [paidOn, setPaidOn] = useState(todayString());
  // null until the user chooses: the wallet then defaults to the one the loan came out of.
  const [pickedWallet, setPickedWallet] = useState<string | null>(null);
  const [wallets, setWallets] = useState<WalletOption[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const left = loan ? outstanding(loan) : 0;

  useEffect(() => {
    if (!open || !loan) return;
    setError(null);
    // Most often the whole rest comes back at once, so start there.
    setAmount(String(fromMinor(outstanding(loan), currency)));
    setPaidOn(todayString());
    setPickedWallet(null);
    api<{ accounts: WalletOption[] }>("/api/lookups")
      .then((lookup) => setWallets(lookup.accounts.filter((a) => !a.archived && a.type !== "stock")))
      .catch((err: unknown) => setError(errorMessage(err)));
  }, [open, loan, currency]);

  const home = loan?.accountId && wallets.some((w) => w.id === loan.accountId) ? loan.accountId : (wallets[0]?.id ?? "");
  const walletId = pickedWallet ?? home;
  const wallet = wallets.find((w) => w.id === walletId);
  const major = Number(amount.replace(",", "."));
  const minor = Number.isFinite(major) && major > 0 ? toMinor(major, currency) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!loan) return;
    setError(null);
    if (minor <= 0) return setError("Enter an amount greater than zero");
    if (minor > left) return setError(`That is more than the ${formatMoney(left, currency)} still owed`);
    if (paidOn < loan.lentOn) return setError("The payment cannot be dated before the day you lent it");

    setSaving(true);
    try {
      await api(`/api/loans/${loan.id}/payments`, { method: "POST", body: { amount: minor, paidOn, accountId: walletId || null } });
      notifyDataChanged({
        title: minor === left ? "Paid back in full" : "Payment recorded",
        detail: `${loan.borrower} · ${formatMoney(minor, currency)}${wallet && walletId ? ` · into ${wallet.name}` : ""}${minor === left ? "" : ` · ${formatMoney(left - minor, currency)} left`}`,
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open && loan !== null} onClose={onClose} title={loan ? `Payment from ${loan.borrower}` : "Record payment"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <p className="text-sm text-muted">{formatMoney(left, currency)} is still owed.</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Amount received (${currency})`} htmlFor="pay-amount">
            <Input id="pay-amount" type="number" step="any" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </Field>
          <Field label="Received on" htmlFor="pay-date">
            <DatePicker id="pay-date" label="Received on" value={paidOn} onChange={setPaidOn} className="glass-field w-full justify-start rounded-2xl text-[15px]" />
          </Field>
        </div>
        <Field
          label="Put it in"
          htmlFor="pay-wallet"
          hint={walletId ? `Records an income of ${minor > 0 ? formatMoney(minor, currency) : "this amount"} in ${wallet?.name ?? "this wallet"}, so its balance goes up.` : "No income is recorded. Pick a wallet to raise its balance."}
        >
          <Select id="pay-wallet" value={walletId} onChange={(e) => setPickedWallet(e.target.value)}>
            <option value="">Not in a wallet</option>
            {wallets.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} · {formatMoney(w.balance, currency)}
              </option>
            ))}
          </Select>
        </Field>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : minor > 0 && minor === left ? "Record full payment" : "Record payment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
