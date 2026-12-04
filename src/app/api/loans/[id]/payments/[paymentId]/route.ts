import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { loanPayments, loans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, unauthorized, withApi } from "@/lib/http";
import { deleteTransaction, getLoan } from "@/lib/loan-store";
import { idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string; paymentId: string }> };

/** Undoes a repayment: it is removed from the loan and, if it was paid into a wallet, its income is removed too. */
export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id, paymentId } = await params;
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(paymentId).success) return apiError(400, "Invalid id");

  const db = getDb();
  const [payment] = await db
    .delete(loanPayments)
    .where(and(eq(loanPayments.id, paymentId), eq(loanPayments.loanId, id), eq(loanPayments.userId, user.id)))
    .returning();
  if (!payment) return notFound("Payment");

  if (payment.transactionId) await deleteTransaction(user.id, payment.transactionId);
  await db
    .update(loans)
    .set({ repaidAmount: sql`greatest(0, ${loans.repaidAmount} - ${payment.amount})`, updatedAt: new Date() })
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)));
  return json({ loan: await getLoan(user.id, id) });
});
