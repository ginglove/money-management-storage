import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { attachSessionCookie, createSession, verifyPassword } from "@/lib/auth";
import { apiError, json, parseBody, withApi } from "@/lib/http";
import { loginSchema } from "@/lib/validation";

export const POST = withApi(async (req: NextRequest) => {
  const parsed = await parseBody(req, loginSchema);
  if (!parsed.ok) return parsed.response;
  const { email, password } = parsed.data;

  const [row] = await getDb()
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      currency: users.currency,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  const valid = await verifyPassword(password, row?.passwordHash);
  if (!row || !valid) return apiError(401, "Email or password is incorrect");

  const { token, expires } = await createSession(row.id);
  const res = json({ user: { id: row.id, email: row.email, name: row.name, currency: row.currency } });
  attachSessionCookie(res, token, expires);
  return res;
});
