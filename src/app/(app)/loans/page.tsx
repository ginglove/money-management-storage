"use client";

import { useCallback, useMemo, useState } from "react";
import { BellRing, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, Input, PageHeader, Spinner } from "@/components/ui";
import { LoanForm } from "@/components/loan-form";
import { LoanStatusPill } from "@/components/loan-status";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged, useLoader } from "@/lib/data-events";
import { todayString } from "@/lib/dates";
import { loanStatus, outstanding, sortLoans, summarizeLoans, type LoanRow } from "@/lib/loans";
import { formatMoney, toMinor } from "@/lib/money";
import { useAuthCurrency } from "@/lib/use-currency";

type View = "open" | "paid";

export default function LoansPage() {
  const currency = useAuthCurrency();
  const load = useCallback(() => api<{ loans: LoanRow[] }>("/api/loans"), []);
  const { data, error, loading } = useLoader(load);
  const [view, setView] = useState<View>("open");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<LoanRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const today = todayString();
  const loans = useMemo(() => data?.loans ?? [], [data]);
  const sorted = useMemo(() => sortLoans(loans, today), [loans, today]);
  const summary = useMemo(() => summarizeLoans(loans, today), [loans, today]);
  const borrowers = useMemo(() => [...new Set(loans.map((l) => l.borrower))].sort((a, b) => a.localeCompare(b)), [loans]);

  async function remove(l: LoanRow) {
    if (!window.confirm(`Delete the loan to ${l.borrower}? This cannot be undone.`)) return;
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
                  onError={setActionError}
                />
              ))}
            </ul>
          )}
        </>
      )}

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
  onError,
}: {
  loan: LoanRow;
  today: string;
  currency: string;
  onEdit: () => void;
  onDelete: () => void;
  onError: (m: string | null) => void;
}) {
  const [payment, setPayment] = useState("");
  const [busy, setBusy] = useState(false);
  const status = loanStatus(loan, today);
  const left = outstanding(loan);
  const pct = loan.amount ? Math.min(100, Math.round((loan.repaidAmount / loan.amount) * 100)) : 0;

  async function repay(nextRepaid: number, title: string) {
    setBusy(true);
    onError(null);
    try {
      await api(`/api/loans/${loan.id}`, { method: "PATCH", body: { repaidAmount: nextRepaid } });
      setPayment("");
      notifyDataChanged({ title, detail: `${loan.borrower} · ${formatMoney(Math.max(0, loan.amount - nextRepaid), currency)} left` });
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function addPayment() {
    const major = Number(payment.replace(",", "."));
    if (!Number.isFinite(major) || major <= 0) {
      onError("Enter an amount greater than zero");
      return;
    }
    const minor = toMinor(major, currency);
    if (minor > left) {
      onError(`That is more than the ${formatMoney(left, currency)} still owed`);
      return;
    }
    void repay(loan.repaidAmount + minor, minor === left ? "Paid back in full" : "Payment recorded");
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
        </dl>

        {loan.contact && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Phone className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="min-w-0 truncate">{loan.contact}</span>
          </p>
        )}
        {loan.note && <p className="text-sm text-muted">{loan.note}</p>}

        {left > 0 && (
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <Field label="Payment received" htmlFor={`loan-pay-${loan.id}`}>
              <Input id={`loan-pay-${loan.id}`} type="number" step="any" min="0" inputMode="decimal" value={payment} onChange={(e) => setPayment(e.target.value)} placeholder="0" />
            </Field>
            <Button className="self-end" disabled={busy || !payment} onClick={addPayment}>
              Record
            </Button>
            <Button className="self-end" variant="secondary" disabled={busy} onClick={() => repay(loan.amount, "Paid back in full")}>
              Paid in full
            </Button>
          </div>
        )}
      </Card>
    </li>
  );
}
