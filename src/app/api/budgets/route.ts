import { z } from "zod";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { budgets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { monthOf } from "@/lib/dates";
import { apiError, json, parseBody, parseSearch, unauthorized, withApi } from "@/lib/http";
import { ownsCategory } from "@/lib/ownership";
import { budgetsWithSpent } from "@/lib/queries";
import { budgetInputSchema, monthSchema } from "@/lib/validation";

export const GET = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = parseSearch(req, z.object({ month: monthSchema.optional() }));
  if (!parsed.ok) return parsed.response;
  const month = parsed.data.month ?? monthOf();
  return json({ month, budgets: await budgetsWithSpent(user.id, month) });
});

/** Creates or updates the monthly budget for an expense category. */
export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, budgetInputSchema);
  if (!parsed.ok) return parsed.response;
  if (!(await ownsCategory(user.id, parsed.data.categoryId, "expense"))) {
    return apiError(400, "Pick one of your expense categories");
  }

  const [saved] = await getDb()
    .insert(budgets)
    .values({ userId: user.id, categoryId: parsed.data.categoryId, amount: parsed.data.amount })
    .onConflictDoUpdate({
      target: [budgets.userId, budgets.categoryId],
      set: { amount: parsed.data.amount },
    })
    .returning({ id: budgets.id });
  return json({ id: saved.id }, 201);
});
