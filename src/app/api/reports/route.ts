import { z } from "zod";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { DATE_REGEX } from "@/lib/dates";
import { json, parseSearch, unauthorized, withApi, apiError } from "@/lib/http";
import { expenseByCategory, incomeByCategory, listAccountsWithBalance, totalsByType } from "@/lib/queries";

const rangeSchema = z
  .object({
    from: z.string().regex(DATE_REGEX, "from must be YYYY-MM-DD"),
    to: z.string().regex(DATE_REGEX, "to must be YYYY-MM-DD"),
  })
  .refine((v) => v.from <= v.to, { message: "'from' must be on or before 'to'", path: ["to"] });

export const GET = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = parseSearch(req, rangeSchema);
  if (!parsed.ok) return parsed.response;
  const { from, to } = parsed.data;
  if (from === undefined || to === undefined) return apiError(400, "from and to are required");

  const [totals, expenses, incomes, accounts] = await Promise.all([
    totalsByType(user.id, from, to),
    expenseByCategory(user.id, from, to),
    incomeByCategory(user.id, from, to),
    listAccountsWithBalance(user.id),
  ]);
  return json({
    from,
    to,
    totals: { ...totals, net: totals.income - totals.expense },
    expenseByCategory: expenses,
    incomeByCategory: incomes,
    accounts,
  });
});
