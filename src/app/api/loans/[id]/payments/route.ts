import { and, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { loanPayments, loans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { deleteTransaction, getLoan, recordRepaymentIncome, walletProblem } from "@/lib/loan-store";
import { idSchema, loanPaymentInputSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

/**
 * Records money coming back on a loan. When a wallet is given, the same request records an income in it,
 * so the wallet balance goes up by the amount received.
 */
export const POST = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const [loan] = await getDb()
    .select()
    .from(loans)
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)))
    .limit(1);
  if (!loan) return notFound("Loan");

  const parsed = await parseBody(req, loanPaymentInputSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  if (input.amount > loan.amount - loan.repaidAmount) {
    return apiError(400, "That is more than is still owed on this loan", [{ path: "amount", message: "That is more than is still owed on this loan" }]);
  }
  if (input.paidOn < loan.lentOn) {
    return apiError(400, "The payment cannot be dated before the loan", [{ path: "paidOn", message: "The payment cannot be dated before the loan" }]);
  }
  if (input.accountId) {
    const problem = await walletProblem(user.id, input.accountId);
    if (problem) return apiError(400, problem, [{ path: "accountId", message: problem }]);
  }

  const db = getDb();
  const transactionId = input.accountId
    ? await recordRepaymentIncome(user.id, { accountId: input.accountId, amount: input.amount, paidOn: input.paidOn, borrower: loan.borrower })
    : null;
  let paymentId: string | null = null;
  try {
    [{ id: paymentId }] = await db
      .insert(loanPayments)
      .values({ userId: user.id, loanId: id, amount: input.amount, paidOn: input.paidOn, accountId: input.accountId, transactionId })
      .returning({ id: loanPayments.id });
    // The guard in the WHERE makes two payments sent at once unable to repay more than the loan.
    const updated = await db
      .update(loans)
      .set({ repaidAmount: sql`${loans.repaidAmount} + ${input.amount}`, updatedAt: new Date() })
      .where(and(eq(loans.id, id), eq(loans.userId, user.id), sql`${loans.repaidAmount} + ${input.amount} <= ${loans.amount}`))
      .returning({ id: loans.id });
    if (updated.length === 0) throw new Error("overpaid");
  } catch (err) {
    // The driver has no multi-statement transactions, so undo what was written by hand.
    if (paymentId) await db.delete(loanPayments).where(eq(loanPayments.id, paymentId)).catch(() => undefined);
    if (transactionId) await deleteTransaction(user.id, transactionId).catch(() => undefined);
    if (err instanceof Error && err.message === "overpaid") return apiError(409, "This loan was just paid in the meantime. Reload and try again");
    throw err;
  }
  return json({ loan: await getLoan(user.id, id) }, 201);
});
