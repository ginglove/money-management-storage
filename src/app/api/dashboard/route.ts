import { z } from "zod";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { goals } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { monthOf, monthRange } from "@/lib/dates";
import { parseSearch, unauthorized, withApi, json } from "@/lib/http";
import {
  budgetsWithSpent,
  expenseByCategory,
  listAccountsWithBalance,
  monthlyTrend,
  totalsByType,
  transactionRows,
} from "@/lib/queries";
import { monthSchema } from "@/lib/validation";
import { eq } from "drizzle-orm";

export const GET = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = parseSearch(req, z.object({ month: monthSchema.optional() }));
  if (!parsed.ok) return parsed.response;
  const month = parsed.data.month ?? monthOf();
  const { from, to } = monthRange(month);

  const [accountList, totals, trend, categoriesSpent, budgetList, recent, goalRows] = await Promise.all([
    listAccountsWithBalance(user.id),
    totalsByType(user.id, from, to),
    monthlyTrend(user.id, month, 6),
    expenseByCategory(user.id, from, to),
    budgetsWithSpent(user.id, month),
    transactionRows(user.id, {}, 8, 0),
    getDb().select().from(goals).where(eq(goals.userId, user.id)),
  ]);

  const activeAccounts = accountList.filter((a) => !a.archived);
  return json({
    month,
    currency: user.currency,
    totalBalance: activeAccounts.reduce((sum, a) => sum + a.balance, 0),
    accounts: accountList,
    totals: { ...totals, net: totals.income - totals.expense },
    trend,
    expenseByCategory: categoriesSpent,
    budgets: budgetList,
    recent,
    goals: goalRows,
  });
});
