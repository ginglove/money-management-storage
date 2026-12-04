"use client";

import { useCallback, useMemo, useState } from "react";
import { BellRing, Pencil, Phone, Plus, Trash2, Undo2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, PageHeader, Spinner } from "@/components/ui";
import { LoanForm } from "@/components/loan-form";
import { LoanPaymentForm } from "@/components/loan-payment-form";
import { LoanStatusPill } from "@/components/loan-status";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged, useLoader } from "@/lib/data-events";
import { todayString } from "@/lib/dates";
import { loanStatus, outstanding, sortLoans, summarizeLoans, type LoanPayment, type LoanRow } from "@/lib/loans";
import { formatMoney } from "@/lib/money";
import { useAuthCurrency } from "@/lib/use-currency";

type View = "open" | "paid";

export default function LoansPage() {
  const currency = useAuthCurrency();
  const load = useCallback(() => api<{ loans: LoanRow[] }>("/api/loans"), []);
  const { data, error, loading } = useLoader(load);
  const [view, setView] = useState<View>("open");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LoanRow | null>(null);
  const [paying, setPaying] = useState<LoanRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const today = todayString();
  const loans = useMemo(() => data?.loans ?? [], [data]);
  const sorted = useMemo(() => sortLoans(loans, today), [loans, today]);
  const summary = useMemo(() => summarizeLoans(loans, today), [loans, today]);
  const borrowers = useMemo(() => [...new Set(loans.map((l) => l.borrower))].sort((a, b) => a.localeCompare(b)), [loans]);

  async function remove(l: LoanRow) {
    const expenseNote = l.accountId ? ` Its "Loan" expense stays in ${l.accountName ?? "the wallet"}: delete it from Transactions if it was a mistake.` : "";
    if (!window.confirm(`Delete the loan to ${l.borrower}?${expenseNote}`)) return;
    try {
      await api(`/api/loans/${l.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Loan deleted", detail: l.borrower });
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  if (loading && !data) return <Spinner label="Loading loans" />;
  if (error) return <Alert>{error}</Alert>;

  const open = sorted.filter((l) => outstanding(l) > 0);
  const paid = sorted.filter((l) => outstanding(l) === 0);
  const shown = view === "open" ? open : paid;

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Loans"
        subtitle="Money you have lent, and when you are due to get it back."
        action={
          <Button onClick={openNew}>
            <Plus className="h-4 w-4" /> Lend money
          </Button>
        }
      />
      {actionError && <Alert>{actionError}</Alert>}

      {loans.length > 0 && (
        <section aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Card className="col-span-2 sm:col-span-1">
            <p className="text-sm font-semibold text-muted">Still owed to you</p>
            <p className="display-num mt-1 text-3xl font-bold">{formatMoney(summary.outstanding, currency)}</p>
          </Card>
          <Card>
            <p className="text-sm font-semibold text-muted">Open loans</p>
            <p className="display-num mt-1 text-3xl font-bold">{summary.openCount}</p>
          </Card>
          <Card>
            <p className="text-sm font-semibold text-muted">Overdue</p>
            <p className={`display-num mt-1 text-3xl font-bold ${summary.overdueCount > 0 ? "text-spend" : ""}`}>{summary.overdueCount}</p>
          </Card>
        </section>
      )}

      {summary.attention.length > 0 && (
        <div role="note" className="glass flex items-start gap-3 p-4">
          <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
          <p className="text-sm">
            <span className="font-bold">
              {summary.attention.length} {summary.attention.length === 1 ? "loan needs" : "loans need"} your attention.
            </span>{" "}
            <span className="text-muted">They are listed first below.</span>
          </p>
        </div>
      )}

      {loans.length === 0 ? (
        <EmptyState
          title="Nobody owes you money"
          body="When a friend borrows from you, note it here with the date they promised to pay it back. Ledgerly reminds you as the day gets near."
          action={<Button onClick={openNew}>Lend money</Button>}
        />
      ) : (
        <>
          <div role="tablist" aria-label="Loan list" className="glass-field flex w-fit gap-1 rounded-full p-1">
            <ViewTab selected={view === "open"} onClick={() => setView("open")} label={`Open (${open.length})`} />
            <ViewTab selected={view === "paid"} onClick={() => setView("paid")} label={`Paid back (${paid.length})`} />
          </div>
          {shown.length === 0 ? (
            <EmptyState
              title={view === "open" ? "Everything is paid back" : "Nothing paid back yet"}
              body={view === "open" ? "No open loans right now." : "Loans move here once they are paid back in full."}
            />
          ) : (
            <ul className="grid gap-5 md:grid-cols-2">
              {shown.map((l) => (
                <LoanCard
                  key={l.id}
                  loan={l}
                  today={today}
                  currency={currency}
                  onEdit={() => {
                    setEditing(l);
                    setFormOpen(true);
                  }}
                  onDelete={() => remove(l)}
                  onPay={() => setPaying(l)}
                  onError={setActionError}
                />
              ))}
            </ul>
          )}
        </>
      )}

      <LoanPaymentForm open={paying !== null} onClose={() => setPaying(null)} currency={currency} loan={paying} />
      <LoanForm open={formOpen} onClose={() => setFormOpen(false)} currency={currency} editing={editing} borrowers={borrowers} />
    </div>
  );
}

function ViewTab({ selected, onClick, label }: { selected: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className="min-h-11 rounded-full px-4 text-sm font-semibold text-muted transition aria-selected:bg-surface aria-selected:font-extrabold aria-selected:text-ink aria-selected:shadow-sm"
    >
      {label}
    </button>
  );
}

function LoanCard({
  loan,
  today,
  currency,
  onEdit,
  onDelete,
  onPay,
  onError,
}: {
  loan: LoanRow;
  today: string;
  currency: string;
  onEdit: () => void;
  onDelete: () => void;
  onPay: () => void;
  onError: (m: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const status = loanStatus(loan, today);
  const left = outstanding(loan);
  const pct = loan.amount ? Math.min(100, Math.round((loan.repaidAmount / loan.amount) * 100)) : 0;
  // Loans from before payments were tracked can have a repaid total with no entries behind it.
  const earlier = loan.repaidAmount - loan.payments.reduce((sum, p) => sum + p.amount, 0);

  async function undo(p: LoanPayment) {
    const walletNote = p.accountName ? ` The income in ${p.accountName} is removed too.` : "";
    if (!window.confirm(`Undo the payment of ${formatMoney(p.amount, currency)} from ${loan.borrower}?${walletNote}`)) return;
    setBusy(true);
    onError(null);
    try {
      await api(`/api/loans/${loan.id}/payments/${p.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Payment removed", detail: `${loan.borrower} · ${formatMoney(p.amount, currency)}` });
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <Card className="grid gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{loan.borrower}</p>
            <div className="mt-1.5">
              <LoanStatusPill status={status} />
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <button type="button" aria-label={`Edit the loan to ${loan.borrower}`} onClick={onEdit} className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink">
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" aria-label={`Delete the loan to ${loan.borrower}`} onClick={onDelete} className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-spend">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="display-num text-2xl font-semibold">{formatMoney(left, currency)}</span>
            <span className="text-sm text-muted">of {formatMoney(loan.amount, currency)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${loan.borrower} has paid back`}>
            <div className="h-full rounded-full bg-income transition-[width]" style={{ width: `${pct}%` }} />
          </div>
          <p className="text-xs text-muted">{left === 0 ? "Paid back in full" : `${pct}% paid back · ${formatMoney(loan.repaidAmount, currency)} so far`}</p>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Lent on</dt>
          <dd className="text-right font-semibold">{loan.lentOn}</dd>
          <dt className="text-muted">Promised back by</dt>
          <dd className="text-right font-semibold">{loan.dueOn ?? "No date"}</dd>
          {loan.accountName && (
            <>
              <dt className="text-muted">Lent from</dt>
              <dd className="truncate text-right font-semibold">{loan.accountName}</dd>
            </>
          )}
        </dl>

        {loan.contact && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{loan.contact}</span>
          </p>
        )}
        {loan.note && <p className="text-sm text-muted">{loan.note}</p>}

        {(loan.payments.length > 0 || earlier > 0) && (
          <details className="group rounded-2xl bg-surface-2 px-3.5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold">
              Payments received
              <span className="text-xs font-semibold text-muted">{loan.payments.length + (earlier > 0 ? 1 : 0)}</span>
            </summary>
            <ul className="grid gap-1 pb-2">
              {loan.payments.map((p) => (
                <li key={p.id} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                  <span className="min-w-0">
                    <span className="num block font-semibold">{formatMoney(p.amount, currency)}</span>
                    <span className="block truncate text-xs text-muted">
                      {p.paidOn}
                      {p.accountName ? ` · into ${p.accountName}` : ""}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Undo the payment of ${formatMoney(p.amount, currency)} on ${p.paidOn}`}
                    onClick={() => undo(p)}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted hover:bg-surface hover:text-spend disabled:opacity-50"
                  >
                    <Undo2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
              {earlier > 0 && (
                <li className="flex min-h-11 items-center justify-between gap-2 text-sm">
                  <span className="text-muted">Earlier payments</span>
                  <span className="num font-semibold">{formatMoney(earlier, currency)}</span>
                </li>
              )}
            </ul>
          </details>
        )}

        {left > 0 && (
          <Button onClick={onPay}>
            Record payment
          </Button>
        )}
      </Card>
    </li>
  );
}
