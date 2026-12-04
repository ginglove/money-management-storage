import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { loans, transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { deleteTransaction, getLoan, loanExpenseNote, recordLoanExpense, walletProblem } from "@/lib/loan-store";
import { idSchema, loanProblem, loanUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const [existing] = await getDb()
    .select()
    .from(loans)
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)))
    .limit(1);
  if (!existing) return notFound("Loan");

  const parsed = await parseBody(req, loanUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const data = parsed.data;
  if (Object.keys(data).length === 0) return apiError(400, "Nothing to update");

  // The cross-field rules must hold for the merged row, not just for the fields that were sent.
  const merged = {
    amount: data.amount ?? existing.amount,
    repaidAmount: existing.repaidAmount,
    lentOn: data.lentOn ?? existing.lentOn,
    dueOn: data.dueOn === undefined ? existing.dueOn : data.dueOn,
  };
  const problem = loanProblem(merged);
  if (problem) return apiError(400, problem.message, [problem]);

  if (data.accountId) {
    const walletIssue = await walletProblem(user.id, data.accountId);
    if (walletIssue) return apiError(400, walletIssue, [{ path: "accountId", message: walletIssue }]);
  }

  // Keep the wallet expense in step with the loan it came from.
  const borrower = data.borrower ?? existing.borrower;
  let transactionId = existing.transactionId;
  if (existing.transactionId) {
    if (data.accountId === null) {
      // Taken out of the wallet after all: remove the expense so the money goes back.
      await deleteTransaction(user.id, existing.transactionId);
      transactionId = null;
    } else if (data.amount !== undefined || data.lentOn !== undefined || data.borrower !== undefined || data.accountId !== undefined) {
      await getDb()
        .update(transactions)
        .set({
          amount: merged.amount,
          occurredOn: merged.lentOn,
          note: loanExpenseNote(borrower),
          ...(data.accountId ? { accountId: data.accountId } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(transactions.id, existing.transactionId), eq(transactions.userId, user.id)));
    }
  } else if (data.accountId && data.accountId !== existing.accountId) {
    // A loan that was not from a wallet now is: record the expense. (Saving an unchanged wallet whose
    // expense the user deleted by hand does not bring it back.)
    transactionId = await recordLoanExpense(user.id, { accountId: data.accountId, amount: merged.amount, lentOn: merged.lentOn, borrower });
  }

  await getDb()
    .update(loans)
    .set({ ...data, transactionId, updatedAt: new Date() })
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)));
  return json({ loan: await getLoan(user.id, id) });
});

/** Deletes the loan record only. Its wallet expense stays: it records money that really left, so remove it from Transactions if it was a mistake. */
export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(loans)
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)))
    .returning({ id: loans.id });
  if (deleted.length === 0) return notFound("Loan");
  return json({ ok: true });
});
