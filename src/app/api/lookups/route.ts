import { asc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, categories } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, unauthorized, withApi } from "@/lib/http";

/** Accounts and categories in one request, for pickers in forms and filters. */
export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const db = getDb();
  const [accountRows, categoryRows] = await Promise.all([
    db
      .select({ id: accounts.id, name: accounts.name, type: accounts.type, color: accounts.color, icon: accounts.icon, archived: accounts.archived })
      .from(accounts)
      .where(eq(accounts.userId, user.id))
      .orderBy(asc(accounts.createdAt)),
    db
      .select({ id: categories.id, name: categories.name, kind: categories.kind, color: categories.color, icon: categories.icon })
      .from(categories)
      .where(eq(categories.userId, user.id))
      .orderBy(asc(categories.kind), asc(categories.name)),
  ]);
  return json({ accounts: accountRows, categories: categoryRows });
});
