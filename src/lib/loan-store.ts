import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, categories, loanPayments, loans, transactions } from "@/db/schema";
import type { LoanPayment } from "./loans";

/** The columns the API returns for a loan, with the name of the wallet it came out of. */
export const loanSelect = {
  id: loans.id,
  borrower: loans.borrower,
  contact: loans.contact,
  amount: loans.amount,
  repaidAmount: loans.repaidAmount,
  lentOn: loans.lentOn,
  dueOn: loans.dueOn,
  remindDaysBefore: loans.remindDaysBefore,
  note: loans.note,
  accountId: loans.accountId,
  accountName: accounts.name,
};

/** Repayments of the user's loans, newest first, grouped by loan. */
async function paymentsByLoan(userId: string, loanId?: string): Promise<Map<string, LoanPayment[]>> {
  const rows = await getDb()
    .select({ id: loanPayments.id, loanId: loanPayments.loanId, amount: loanPayments.amount, paidOn: loanPayments.paidOn, accountName: accounts.name })
    .from(loanPayments)
    .leftJoin(accounts, eq(loanPayments.accountId, accounts.id))
    .where(loanId ? and(eq(loanPayments.userId, userId), eq(loanPayments.loanId, loanId)) : eq(loanPayments.userId, userId))
    .orderBy(desc(loanPayments.paidOn), desc(loanPayments.createdAt));
  const byLoan = new Map<string, LoanPayment[]>();
  for (const { loanId: id, ...payment } of rows) byLoan.set(id, [...(byLoan.get(id) ?? []), payment]);
  return byLoan;
}

export async function listLoans(userId: string) {
  const [rows, payments] = await Promise.all([
    getDb()
      .select(loanSelect)
      .from(loans)
      .leftJoin(accounts, eq(loans.accountId, accounts.id))
      .where(eq(loans.userId, userId))
      // Nulls last: open-ended loans have no date to sort by.
      .orderBy(sql`${loans.dueOn} asc nulls last`, asc(loans.createdAt)),
    paymentsByLoan(userId),
  ]);
  return rows.map((l) => ({ ...l, payments: payments.get(l.id) ?? [] }));
}

export async function getLoan(userId: string, id: string) {
  const [[row], payments] = await Promise.all([
    getDb()
      .select(loanSelect)
      .from(loans)
      .leftJoin(accounts, eq(loans.accountId, accounts.id))
      .where(and(eq(loans.id, id), eq(loans.userId, userId)))
      .limit(1),
    paymentsByLoan(userId, id),
  ]);
  return row ? { ...row, payments: payments.get(id) ?? [] } : null;
}

/** Why this wallet cannot fund a loan, or null when it can. Stock wallets are valued from holdings, not from entries. */
export async function walletProblem(userId: string, accountId: string): Promise<string | null> {
  const [row] = await getDb()
    .select({ type: accounts.type })
    .from(accounts)
    .where(and(eq(accounts.id, accountId), eq(accounts.userId, userId)))
    .limit(1);
  if (!row) return "Wallet not found";
  if (row.type === "stock") return "A stock wallet cannot fund a loan. Choose another wallet";
  return null;
}

/** The user's "Loan" spending category, created again if they deleted it. */
async function loanCategoryId(userId: string): Promise<string> {
  const db = getDb();
  const [found] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.kind, "expense"), sql`lower(${categories.name}) = 'loan'`))
    .limit(1);
  if (found) return found.id;
  const [created] = await db
    .insert(categories)
    .values({ userId, name: "Loan", kind: "expense", color: "#b91c1c", icon: "landmark" })
    .returning({ id: categories.id });
  return created.id;
}

/** The user's income category for money coming back from a loan, created on first use. */
async function repaymentCategoryId(userId: string): Promise<string> {
  const db = getDb();
  const [found] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.kind, "income"), sql`lower(${categories.name}) = 'loan repayment'`))
    .limit(1);
  if (found) return found.id;
  const [created] = await db
    .insert(categories)
    .values({ userId, name: "Loan repayment", kind: "income", color: "#15803d", icon: "landmark" })
    .returning({ id: categories.id });
  return created.id;
}

/** Records money coming back as an "income" in the wallet it was paid into. Returns the transaction id. */
export async function recordRepaymentIncome(
  userId: string,
  payment: { accountId: string; amount: number; paidOn: string; borrower: string },
): Promise<string> {
  const categoryId = await repaymentCategoryId(userId);
  const [created] = await getDb()
    .insert(transactions)
    .values({
      userId,
      type: "income",
      accountId: payment.accountId,
      categoryId,
      amount: payment.amount,
      note: `Repayment from ${payment.borrower}`,
      occurredOn: payment.paidOn,
    })
    .returning({ id: transactions.id });
  return created.id;
}

export function loanExpenseNote(borrower: string): string {
  return `Loan to ${borrower}`;
}

/** Records the lending as a "Loan" expense in the wallet, which is what lowers its balance. Returns the transaction id. */
export async function recordLoanExpense(
  userId: string,
  loan: { accountId: string; amount: number; lentOn: string; borrower: string },
): Promise<string> {
  const categoryId = await loanCategoryId(userId);
  const [created] = await getDb()
    .insert(transactions)
    .values({
      userId,
      type: "expense",
      accountId: loan.accountId,
      categoryId,
      amount: loan.amount,
      note: loanExpenseNote(loan.borrower),
      occurredOn: loan.lentOn,
    })
    .returning({ id: transactions.id });
  return created.id;
}

export async function deleteTransaction(userId: string, id: string): Promise<void> {
  await getDb()
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, userId)));
}
