import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { accounts, categories, users } from "@/db/schema";
import { attachSessionCookie, createSession, hashPassword } from "@/lib/auth";
import { DEFAULT_EXPENSE_CATEGORIES, DEFAULT_INCOME_CATEGORIES } from "@/lib/defaults";
import { apiError, json, parseBody, withApi } from "@/lib/http";
import { registerSchema } from "@/lib/validation";
import type { NextRequest } from "next/server";

export const POST = withApi(async (req: NextRequest) => {
  const parsed = await parseBody(req, registerSchema);
  if (!parsed.ok) return parsed.response;
  const { name, email, password, currency } = parsed.data;

  const db = getDb();
  const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (existing.length > 0) return apiError(409, "An account with this email already exists");

  const passwordHash = await hashPassword(password);
  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash, currency })
    .returning({ id: users.id, email: users.email, name: users.name, currency: users.currency });

  // Seed a starter wallet and the default categories so the app is usable immediately.
  await db.insert(accounts).values({ userId: user.id, name: "Cash wallet", type: "cash", initialBalance: 0 });
  await db.insert(categories).values([
    ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({ userId: user.id, kind: "expense" as const, ...c })),
    ...DEFAULT_INCOME_CATEGORIES.map((c) => ({ userId: user.id, kind: "income" as const, ...c })),
  ]);

  const { token, expires } = await createSession(user.id);
  const res = json({ user }, 201);
  attachSessionCookie(res, token, expires);
  return res;
});
