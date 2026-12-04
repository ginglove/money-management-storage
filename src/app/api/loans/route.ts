import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { loans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, parseBody, unauthorized, withApi } from "@/lib/http";
import { deleteTransaction, getLoan, listLoans, recordLoanExpense, walletProblem } from "@/lib/loan-store";
import { loanInputSchema } from "@/lib/validation";

/** Every loan of the signed-in user. The client works out what is due, because "today" is the user's own date. */
export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return json({ loans: await listLoans(user.id) });
});

/**
 * Lends money. When a wallet is given, the same request records a "Loan" expense in it, so the wallet
 * balance drops by the amount lent.
 */
export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, loanInputSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  if (input.accountId) {
    const problem = await walletProblem(user.id, input.accountId);
    if (problem) return apiError(400, problem, [{ path: "accountId", message: problem }]);
  }

  const transactionId = input.accountId
    ? await recordLoanExpense(user.id, { accountId: input.accountId, amount: input.amount, lentOn: input.lentOn, borrower: input.borrower })
    : null;
  try {
    const [created] = await getDb()
      .insert(loans)
      .values({ ...input, userId: user.id, transactionId })
      .returning({ id: loans.id });
    return json({ loan: await getLoan(user.id, created.id) }, 201);
  } catch (err) {
    // No loan, so no expense: the driver has no multi-statement transactions, so undo it by hand.
    if (transactionId) await deleteTransaction(user.id, transactionId).catch(() => undefined);
    throw err;
  }
});
