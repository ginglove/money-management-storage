import { z } from "zod";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, parseBody, parseSearch, unauthorized, withApi } from "@/lib/http";
import { monthRange, DATE_REGEX } from "@/lib/dates";
import { ownsAccounts, ownsCategory } from "@/lib/ownership";
import { transactionRows, type TransactionFilters } from "@/lib/queries";
import { monthSchema, transactionInputSchema } from "@/lib/validation";

const querySchema = z.object({
  month: monthSchema.optional(),
  from: z.string().regex(DATE_REGEX, "from must be YYYY-MM-DD").optional(),
  to: z.string().regex(DATE_REGEX, "to must be YYYY-MM-DD").optional(),
  type: z.enum(["income", "expense", "transfer"]).optional(),
  accountId: z.uuid().optional(),
  categoryId: z.uuid().optional(),
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});

function resolveRange(q: z.output<typeof querySchema>): Pick<TransactionFilters, "from" | "to"> {
  if (q.month) return monthRange(q.month);
  return { from: q.from, to: q.to };
}

export const GET = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = parseSearch(req, querySchema);
  if (!parsed.ok) return parsed.response;
  const q = parsed.data;

  const filters: TransactionFilters = {
    ...resolveRange(q),
    type: q.type,
    accountId: q.accountId,
    categoryId: q.categoryId,
    q: q.q || undefined,
  };
  const rows = await transactionRows(user.id, filters, q.limit + 1, q.offset);
  const hasMore = rows.length > q.limit;
  return json({ transactions: rows.slice(0, q.limit), hasMore });
});

export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, transactionInputSchema);
  if (!parsed.ok) return parsed.response;
  const input = parsed.data;

  if (!(await ownsAccounts(user.id, [input.accountId, input.type === "transfer" ? input.toAccountId : null]))) {
    return json({ error: "Account not found" }, 400);
  }
  if (input.type !== "transfer" && !(await ownsCategory(user.id, input.categoryId, input.type))) {
    return json({ error: "Category does not match this transaction type" }, 400);
  }

  const [created] = await getDb()
    .insert(transactions)
    .values({
      userId: user.id,
      type: input.type,
      amount: input.amount,
      note: input.note,
      occurredOn: input.occurredOn,
      accountId: input.accountId,
      toAccountId: input.type === "transfer" ? input.toAccountId : null,
      categoryId: input.type === "transfer" ? null : (input.categoryId ?? null),
    })
    .returning({ id: transactions.id });
  return json({ id: created.id }, 201);
});
