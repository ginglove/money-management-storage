import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { listAccountsWithBalance } from "@/lib/queries";
import { accountInputSchema, idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const parsed = await parseBody(req, accountInputSchema.partial());
  if (!parsed.ok) return parsed.response;
  if (Object.keys(parsed.data).length === 0) return apiError(400, "Nothing to update");

  const [updated] = await getDb()
    .update(accounts)
    .set(parsed.data)
    .where(and(eq(accounts.id, id), eq(accounts.userId, user.id)))
    .returning({ id: accounts.id });
  if (!updated) return notFound("Account");

  const all = await listAccountsWithBalance(user.id);
  return json({ account: all.find((a) => a.id === id) });
});

export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, user.id)))
    .returning({ id: accounts.id });
  if (deleted.length === 0) return notFound("Account");
  return json({ ok: true });
});
