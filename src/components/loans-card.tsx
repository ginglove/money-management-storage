"use client";

import Link from "next/link";
import { ArrowUpRight, BellRing, HandCoins } from "lucide-react";
import { LoanStatusPill } from "@/components/loan-status";
import { Card } from "@/components/ui";
import { loanStatus, outstanding, sortLoans } from "@/lib/loans";
import { formatMoney } from "@/lib/money";
import { useLoanRemindersContext } from "@/lib/use-loan-reminders";

/**
 * Loans on the Overview. When something is overdue or due soon it becomes a reminder that leads the page;
 * otherwise it is a quiet summary of what is still owed.
 */
export function LoansCard({ currency, variant }: { currency: string; variant: "reminder" | "summary" }) {
  const { loans, summary, today } = useLoanRemindersContext();
  const reminder = variant === "reminder";
  const rows = reminder
    ? summary.attention.map((a) => a.loan)
    : sortLoans(loans, today).filter((l) => outstanding(l) > 0);
  if (rows.length === 0) return null;
  const shown = rows.slice(0, 3);
  const more = rows.length - shown.length;

  return (
    <Card className={reminder ? "glass-clear ring-2 ring-sun/60" : ""}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sun/30 text-ink" aria-hidden="true">
            {reminder ? <BellRing className="h-[18px] w-[18px]" /> : <HandCoins className="h-[18px] w-[18px]" />}
          </span>
          <div className="min-w-0">
            <h2 className="display-num text-xl font-bold">{reminder ? "Loans to chase" : "Loans"}</h2>
            <p className="truncate text-sm text-muted">
              {reminder
                ? `${rows.length} ${rows.length === 1 ? "loan is" : "loans are"} overdue or due soon`
                : `${formatMoney(summary.outstanding, currency, { compact: true })} still owed to you`}
            </p>
          </div>
        </div>
        <Link href="/loans" className="-my-3 -mr-2 inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-2 text-sm font-bold text-brand hover:underline">
          {reminder ? "Open" : "Manage"} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <ul className="grid gap-2.5">
        {shown.map((l) => (
          <li key={l.id}>
            <Link href="/loans" className="flex min-h-11 items-center justify-between gap-3 rounded-2xl px-1 py-1 hover:bg-surface-2">
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold">{l.borrower}</span>
                <span className="num block truncate text-xs text-muted">{formatMoney(outstanding(l), currency)} owed</span>
              </span>
              <LoanStatusPill status={loanStatus(l, today)} />
            </Link>
          </li>
        ))}
      </ul>
      {more > 0 && <p className="mt-2 text-xs font-semibold text-muted">and {more} more</p>}
    </Card>
  );
}
