import { sql, and, between, eq, gte, inArray, lte, desc, ilike, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { accounts, budgets, categories, transactions } from "@/db/schema";
import { shiftMonth, monthRange } from "./dates";

/**
 * Account balance = initial balance + income in − expenses out − transfers out + transfers in.
 * Computed from grouped totals rather than correlated subqueries: Drizzle renders column
 * references unqualified in single-table selects, which made the subqueries match nothing.
 */
export async function listAccountsWithBalance(userId: string) {
  const db = getDb();
  const [accountRows, byAccount, byTarget] = await Promise.all([
    db
      .select({
        id: accounts.id,
        name: accounts.name,
        type: accounts.type,
        color: accounts.color,
        icon: accounts.icon,
        archived: accounts.archived,
        initialBalance: accounts.initialBalance,
      })
      .from(accounts)
      .where(eq(accounts.userId, userId))
      .orderBy(accounts.createdAt),
    db
      .select({
        accountId: transactions.accountId,
        type: transactions.type,
        total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
      })
      .from(transactions)
      .where(eq(transactions.userId, userId))
      .groupBy(transactions.accountId, transactions.type),
    db
      .select({
        toAccountId: transactions.toAccountId,
        total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
      })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.type, "transfer")))
      .groupBy(transactions.toAccountId),
  ]);

  const movement = new Map<string, number>();
  const add = (id: string | null, delta: number) => {
    if (!id) return;
    movement.set(id, (movement.get(id) ?? 0) + delta);
  };
  for (const row of byAccount) {
    add(row.accountId, row.type === "income" ? row.total : -row.total);
  }
  for (const row of byTarget) {
    add(row.toAccountId, row.total);
  }

  return accountRows.map((account) => ({
    ...account,
    balance: account.initialBalance + (movement.get(account.id) ?? 0),
  }));
}

export type TransactionFilters = {
  from?: string;
  to?: string;
  type?: "income" | "expense" | "transfer";
  accountId?: string;
  categoryId?: string;
  q?: string;
};

const toAccount = alias(accounts, "to_account");

export function transactionRows(userId: string, filters: TransactionFilters, limit: number, offset: number) {
  const conditions: SQL[] = [eq(transactions.userId, userId)];
  if (filters.from) conditions.push(gte(transactions.occurredOn, filters.from));
  if (filters.to) conditions.push(lte(transactions.occurredOn, filters.to));
  if (filters.type) conditions.push(eq(transactions.type, filters.type));
  if (filters.accountId) {
    conditions.push(
      sql`(${transactions.accountId} = ${filters.accountId} or ${transactions.toAccountId} = ${filters.accountId})`,
    );
  }
  if (filters.categoryId) conditions.push(eq(transactions.categoryId, filters.categoryId));
  if (filters.q) conditions.push(ilike(transactions.note, `%${escapeLike(filters.q)}%`));

  return getDb()
    .select({
      id: transactions.id,
      type: transactions.type,
      amount: transactions.amount,
      note: transactions.note,
      occurredOn: transactions.occurredOn,
      accountId: transactions.accountId,
      accountName: accounts.name,
      toAccountId: transactions.toAccountId,
      toAccountName: toAccount.name,
      categoryId: transactions.categoryId,
      categoryName: categories.name,
      categoryColor: categories.color,
      categoryIcon: categories.icon,
    })
    .from(transactions)
    .innerJoin(accounts, eq(transactions.accountId, accounts.id))
    .leftJoin(toAccount, eq(transactions.toAccountId, toAccount.id))
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(and(...conditions))
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt))
    .limit(limit)
    .offset(offset);
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Income and expense totals for a date range (transfers excluded). */
export async function totalsByType(userId: string, from: string, to: string) {
  const rows = await getDb()
    .select({
      type: transactions.type,
      total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        between(transactions.occurredOn, from, to),
        inArray(transactions.type, ["income", "expense"]),
      ),
    )
    .groupBy(transactions.type);

  const income = rows.find((r) => r.type === "income");
  const expense = rows.find((r) => r.type === "expense");
  return {
    income: income?.total ?? 0,
    expense: expense?.total ?? 0,
    incomeCount: income?.count ?? 0,
    expenseCount: expense?.count ?? 0,
  };
}

/** Monthly income/expense totals for the `months` months ending at `endMonth` (inclusive). */
export async function monthlyTrend(userId: string, endMonth: string, months: number) {
  const startMonth = shiftMonth(endMonth, -(months - 1));
  const from = monthRange(startMonth).from;
  const to = monthRange(endMonth).to;

  const rows = await getDb()
    .select({
      month: sql<string>`to_char(${transactions.occurredOn}, 'YYYY-MM')`,
      type: transactions.type,
      total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.userId, userId),
        between(transactions.occurredOn, from, to),
        inArray(transactions.type, ["income", "expense"]),
      ),
    )
    .groupBy(sql`to_char(${transactions.occurredOn}, 'YYYY-MM')`, transactions.type);

  const series: { month: string; income: number; expense: number }[] = [];
  for (let i = 0; i < months; i++) {
    const month = shiftMonth(startMonth, i);
    series.push({
      month,
      income: rows.find((r) => r.month === month && r.type === "income")?.total ?? 0,
      expense: rows.find((r) => r.month === month && r.type === "expense")?.total ?? 0,
    });
  }
  return series;
}

/** Expense totals grouped by category for a date range. */
export async function expenseByCategory(userId: string, from: string, to: string) {
  return getDb()
    .select({
      categoryId: transactions.categoryId,
      name: categories.name,
      color: categories.color,
      icon: categories.icon,
      total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "expense"),
        between(transactions.occurredOn, from, to),
      ),
    )
    .groupBy(transactions.categoryId, categories.name, categories.color, categories.icon)
    .orderBy(desc(sql`sum(${transactions.amount})`));
}

/** Income totals grouped by category for a date range. */
export async function incomeByCategory(userId: string, from: string, to: string) {
  return getDb()
    .select({
      categoryId: transactions.categoryId,
      name: categories.name,
      color: categories.color,
      icon: categories.icon,
      total: sql<number>`coalesce(sum(${transactions.amount}), 0)`.mapWith(Number),
      count: sql<number>`count(*)`.mapWith(Number),
    })
    .from(transactions)
    .leftJoin(categories, eq(transactions.categoryId, categories.id))
    .where(
      and(
        eq(transactions.userId, userId),
        eq(transactions.type, "income"),
        between(transactions.occurredOn, from, to),
      ),
    )
    .groupBy(transactions.categoryId, categories.name, categories.color, categories.icon)
    .orderBy(desc(sql`sum(${transactions.amount})`));
}

/** Budgets with the amount spent so far in the given month. */
export async function budgetsWithSpent(userId: string, month: string) {
  const { from, to } = monthRange(month);
  const spentRows = await expenseByCategory(userId, from, to);
  const spentMap = new Map(spentRows.map((r) => [r.categoryId, r.total]));

  const rows = await getDb()
    .select({
      id: budgets.id,
      categoryId: budgets.categoryId,
      amount: budgets.amount,
      categoryName: categories.name,
      categoryColor: categories.color,
      categoryIcon: categories.icon,
    })
    .from(budgets)
    .innerJoin(categories, eq(budgets.categoryId, categories.id))
    .where(eq(budgets.userId, userId))
    .orderBy(categories.name);

  return rows.map((r) => ({
    ...r,
    spent: spentMap.get(r.categoryId) ?? 0,
  }));
}
