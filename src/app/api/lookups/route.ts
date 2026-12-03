import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { categories, transactions } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, unauthorized, withApi } from "@/lib/http";
import { listAccountsWithBalance } from "@/lib/queries";

/**
 * Accounts and categories in one request, for pickers in forms and filters.
 * Accounts come richest first, each with its balance, so the wallet people most likely spend from is at the top.
 */
export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const db = getDb();
  const [allAccounts, baseCategories, usage] = await Promise.all([
    listAccountsWithBalance(user.id),
    db
      .select({ id: categories.id, name: categories.name, kind: categories.kind, color: categories.color, icon: categories.icon })
      .from(categories)
      .where(eq(categories.userId, user.id))
      .orderBy(asc(categories.kind), asc(categories.name)),
    // How many entries each category has: the add-transaction sheet lists the most used first.
    db
      .select({ categoryId: transactions.categoryId, uses: sql<number>`count(*)`.mapWith(Number) })
      .from(transactions)
      .where(eq(transactions.userId, user.id))
      .groupBy(transactions.categoryId),
  ]);
  const usesById = new Map(usage.map((u) => [u.categoryId, u.uses]));
  const categoryRows = baseCategories.map((c) => ({ ...c, uses: usesById.get(c.id) ?? 0 }));
  const accountRows = allAccounts
    .map((a) => ({ id: a.id, name: a.name, type: a.type, color: a.color, icon: a.icon, archived: a.archived, balance: a.balance }))
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name));
  return json({ accounts: accountRows, categories: categoryRows });
});
