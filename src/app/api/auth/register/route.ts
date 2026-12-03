import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { attachSessionCookie, createSession, getCurrentUser, hashPassword } from "@/lib/auth";
import { apiError, json, parseBody, withApi } from "@/lib/http";
import { PRIVACY_POLICY_VERSION } from "@/lib/privacy";
import { seedStarterData } from "@/lib/seed-user";
import { registerSchema } from "@/lib/validation";

/**
 * Creates an account. When the caller is a guest, the guest profile is upgraded in place,
 * so every transaction already recorded stays attached to the new account.
 */
export const POST = withApi(async (req: NextRequest) => {
  const parsed = await parseBody(req, registerSchema);
  if (!parsed.ok) return parsed.response;
  const { name, email, password, currency } = parsed.data;
  const consent = { privacyPolicyVersion: PRIVACY_POLICY_VERSION, privacyAcceptedAt: new Date() };

  const db = getDb();
  const taken = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (taken.length > 0) return apiError(409, "An account with this email already exists");

  const passwordHash = await hashPassword(password);
  const guest = await getCurrentUser();

  if (guest?.isGuest) {
    // Keep the guest's currency: their existing amounts were recorded in it.
    const [upgraded] = await db
      .update(users)
      .set({ name, email, passwordHash, isGuest: false, ...consent })
      .where(eq(users.id, guest.id))
      .returning({ id: users.id, email: users.email, name: users.name, currency: users.currency });
    return json({ user: { ...upgraded, isGuest: false }, upgraded: true });
  }

  const [user] = await db
    .insert(users)
    .values({ name, email, passwordHash, currency, ...consent })
    .returning({ id: users.id, email: users.email, name: users.name, currency: users.currency });
  await seedStarterData(user.id);

  const { token, expires } = await createSession(user.id);
  const res = json({ user: { ...user, isGuest: false } }, 201);
  attachSessionCookie(res, token, expires);
  return res;
});
