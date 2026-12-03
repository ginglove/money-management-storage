import { and, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, categories } from "@/db/schema";

/** True when every given account id exists and belongs to the user. */
export async function ownsAccounts(userId: string, ids: (string | null | undefined)[]): Promise<boolean> {
  const unique = [...new Set(ids.filter((v): v is string => Boolean(v)))];
  if (unique.length === 0) return true;
  const rows = await getDb()
    .select({ id: accounts.id })
    .from(accounts)
    .where(and(eq(accounts.userId, userId), inArray(accounts.id, unique)));
  return rows.length === unique.length;
}

/** True when the category exists, belongs to the user and has the expected kind. */
export async function ownsCategory(
  userId: string,
  categoryId: string | null | undefined,
  kind: "income" | "expense",
): Promise<boolean> {
  if (!categoryId) return true;
  const rows = await getDb()
    .select({ id: categories.id })
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.id, categoryId), eq(categories.kind, kind)))
    .limit(1);
  return rows.length === 1;
}
