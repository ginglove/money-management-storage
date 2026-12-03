import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { accounts } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, parseBody, unauthorized, withApi } from "@/lib/http";
import { listAccountsWithBalance } from "@/lib/queries";
import { accountInputSchema } from "@/lib/validation";

export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  return json({ accounts: await listAccountsWithBalance(user.id) });
});

export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, accountInputSchema);
  if (!parsed.ok) return parsed.response;

  const [created] = await getDb()
    .insert(accounts)
    .values({ ...parsed.data, userId: user.id, archived: parsed.data.archived ?? false })
    .returning({ id: accounts.id });
  const all = await listAccountsWithBalance(user.id);
  return json({ account: all.find((a) => a.id === created.id) }, 201);
});
