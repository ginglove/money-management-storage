import { getDb } from "@/db";
import { users } from "@/db/schema";
import { attachSessionCookie, createSession, getCurrentUser } from "@/lib/auth";
import { json, withApi } from "@/lib/http";
import { seedStarterData } from "@/lib/seed-user";

/**
 * Starts a guest profile: no email or password, full access to the app.
 * The guest can register later and keep every transaction (see /api/auth/register).
 */
export const POST = withApi(async () => {
  const existing = await getCurrentUser();
  if (existing) return json({ user: existing });

  const [guest] = await getDb()
    .insert(users)
    .values({ name: "Guest", isGuest: true, currency: "VND" })
    .returning({ id: users.id, name: users.name, currency: users.currency });
  await seedStarterData(guest.id);

  const { token, expires } = await createSession(guest.id);
  const res = json({ user: { ...guest, email: null, isGuest: true } }, 201);
  attachSessionCookie(res, token, expires);
  return res;
});
