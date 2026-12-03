import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { ownsAccounts, ownsCategory } from "@/lib/ownership";
import { idSchema, transactionInputSchema, transactionUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const [existing] = await getDb()
    .select()
    .from(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .limit(1);
  if (!existing) return notFound("Transaction");

  const parsed = await parseBody(req, transactionUpdateSchema);
  if (!parsed.ok) return parsed.response;
  if (Object.keys(parsed.data).length === 0) return apiError(400, "Nothing to update");

  // Re-validate the merged record so every rule (transfer rules, amounts, dates) still holds.
  const merged = {
    type: existing.type,
    amount: parsed.data.amount ?? existing.amount,
    note: parsed.data.note ?? existing.note,
    occurredOn: parsed.data.occurredOn ?? existing.occurredOn,
    accountId: parsed.data.accountId ?? existing.accountId,
    toAccountId: parsed.data.toAccountId !== undefined ? parsed.data.toAccountId : existing.toAccountId,
    categoryId: parsed.data.categoryId !== undefined ? parsed.data.categoryId : existing.categoryId,
  };
  const checked = transactionInputSchema.safeParse(merged);
  if (!checked.success) {
    return apiError(400, checked.error.issues[0]?.message ?? "Invalid transaction");
  }
  const input = checked.data;

  if (!(await ownsAccounts(user.id, [input.accountId, input.type === "transfer" ? input.toAccountId : null]))) {
    return apiError(400, "Account not found");
  }
  if (input.type !== "transfer" && !(await ownsCategory(user.id, input.categoryId, input.type))) {
    return apiError(400, "Category does not match this transaction type");
  }

  await getDb()
    .update(transactions)
    .set({
      amount: input.amount,
      note: input.note,
      occurredOn: input.occurredOn,
      accountId: input.accountId,
      toAccountId: input.type === "transfer" ? input.toAccountId : null,
      categoryId: input.type === "transfer" ? null : (input.categoryId ?? null),
      updatedAt: new Date(),
    })
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)));
  return json({ ok: true });
});

export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(transactions)
    .where(and(eq(transactions.id, id), eq(transactions.userId, user.id)))
    .returning({ id: transactions.id });
  if (deleted.length === 0) return notFound("Transaction");
  return json({ ok: true });
});
