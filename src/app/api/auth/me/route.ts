import { eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, parseBody, unauthorized, withApi } from "@/lib/http";
import { profileUpdateSchema } from "@/lib/validation";

export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return json({ user });
});

export const PATCH = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, profileUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const [updated] = await getDb()
    .update(users)
    .set(parsed.data)
    .where(eq(users.id, user.id))
    .returning({ id: users.id, email: users.email, name: users.name, currency: users.currency });
  return json({ user: updated });
});
