import { isValidDateString } from "./dates";

/** One repayment: what came back, when, and which wallet it was paid into (null: not recorded in a wallet). */
export type LoanPayment = {
  id: string;
  amount: number;
  paidOn: string;
  accountName: string | null;
};

/** A loan as the API returns it. `dueOn` is null for an open-ended loan, which never triggers a reminder. */
export type LoanRow = {
  id: string;
  borrower: string;
  contact: string;
  amount: number;
  repaidAmount: number;
  lentOn: string;
  dueOn: string | null;
  remindDaysBefore: number;
  note: string;
  /** The wallet the money came out of, when the loan was recorded as a wallet expense. */
  accountId: string | null;
  accountName: string | null;
  /** Repayments, newest first. Older loans may have a repaid total with no entries behind it. */
  payments: LoanPayment[];
};

export type LoanStatusKind = "settled" | "overdue" | "due-today" | "due-soon" | "upcoming" | "open-ended";

export type LoanStatus = {
  kind: LoanStatusKind;
  /** Whole days until the due date: negative when overdue, null with no due date. */
  daysLeft: number | null;
};

export const DEFAULT_REMIND_DAYS = 3;
export const MAX_REMIND_DAYS = 30;

const DAY_MS = 86_400_000;

/** Whole calendar days from `from` to `to` (both YYYY-MM-DD). Uses UTC so daylight saving never skews it. */
export function daysBetween(from: string, to: string): number {
  if (!isValidDateString(from) || !isValidDateString(to)) return 0;
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / DAY_MS);
}

export function outstanding(loan: Pick<LoanRow, "amount" | "repaidAmount">): number {
  return Math.max(0, loan.amount - loan.repaidAmount);
}

/** Where a loan stands today. `today` is the user's local date, so a reminder flips at their midnight. */
export function loanStatus(loan: LoanRow, today: string): LoanStatus {
  if (outstanding(loan) === 0) return { kind: "settled", daysLeft: null };
  if (!loan.dueOn) return { kind: "open-ended", daysLeft: null };
  const daysLeft = daysBetween(today, loan.dueOn);
  if (daysLeft < 0) return { kind: "overdue", daysLeft };
  if (daysLeft === 0) return { kind: "due-today", daysLeft };
  if (daysLeft <= loan.remindDaysBefore) return { kind: "due-soon", daysLeft };
  return { kind: "upcoming", daysLeft };
}

/** True for the states that should raise a reminder. */
export function needsAttention(kind: LoanStatusKind): boolean {
  return kind === "overdue" || kind === "due-today" || kind === "due-soon";
}

/** Short human wording for a status: "Due today", "Due in 3 days", "5 days overdue". */
export function statusLabel(status: LoanStatus): string {
  const n = status.daysLeft ?? 0;
  switch (status.kind) {
    case "settled":
      return "Paid back";
    case "open-ended":
      return "No due date";
    case "overdue":
      return `${-n} ${-n === 1 ? "day" : "days"} overdue`;
    case "due-today":
      return "Due today";
    default:
      return n === 1 ? "Due tomorrow" : `Due in ${n} days`;
  }
}

const RANK: Record<LoanStatusKind, number> = {
  overdue: 0,
  "due-today": 1,
  "due-soon": 2,
  upcoming: 3,
  "open-ended": 4,
  settled: 5,
};

/** Most urgent first: overdue (longest first), then by nearest due date, open-ended, and settled last. */
export function sortLoans(loans: LoanRow[], today: string): LoanRow[] {
  return [...loans].sort((a, b) => {
    const sa = loanStatus(a, today);
    const sb = loanStatus(b, today);
    if (RANK[sa.kind] !== RANK[sb.kind]) return RANK[sa.kind] - RANK[sb.kind];
    if (sa.daysLeft !== null && sb.daysLeft !== null && sa.daysLeft !== sb.daysLeft) return sa.daysLeft - sb.daysLeft;
    return a.borrower.localeCompare(b.borrower);
  });
}

export type LoanSummary = {
  /** Money still owed to the user across every open loan. */
  outstanding: number;
  openCount: number;
  overdueCount: number;
  /** Loans that should raise a reminder right now (overdue, due today, or inside the reminder window). */
  attention: { loan: LoanRow; status: LoanStatus }[];
};

export function summarizeLoans(loans: LoanRow[], today: string): LoanSummary {
  let total = 0;
  let openCount = 0;
  let overdueCount = 0;
  const attention: LoanSummary["attention"] = [];
  for (const loan of sortLoans(loans, today)) {
    const status = loanStatus(loan, today);
    if (status.kind === "settled") continue;
    total += outstanding(loan);
    openCount += 1;
    if (status.kind === "overdue") overdueCount += 1;
    if (needsAttention(status.kind)) attention.push({ loan, status });
  }
  return { outstanding: total, openCount, overdueCount, attention };
}
