import { getDb } from "@/db";
import { accounts, categories } from "@/db/schema";
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from "./defaults";

/** Gives a new profile a starter wallet and the default categories so it works immediately. */
export async function seedStarterData(userId: string): Promise<void> {
  const db = getDb();
  await db.insert(accounts).values({ userId, name: "Cash wallet", type: "cash", initialBalance: 0, color: "#14b88a", icon: "wallet" });
  await db.insert(categories).values([
    ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ userId, kind: "expense" as const, ...c })),
    ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ userId, kind: "income" as const, ...c })),
  ]);
}
