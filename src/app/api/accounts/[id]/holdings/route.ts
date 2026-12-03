import { and, asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { accounts, stockHoldings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { holdingInputSchema, idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const rows = await getDb()
    .select({
      id: stockHoldings.id,
      symbol: stockHoldings.symbol,
      quantity: stockHoldings.quantity,
      avgCost: stockHoldings.avgCost,
    })
    .from(stockHoldings)
    .where(and(eq(stockHoldings.accountId, id), eq(stockHoldings.userId, user.id)))
    .orderBy(asc(stockHoldings.symbol));
  return json({ holdings: rows });
});

export const POST = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const parsed = await parseBody(req, holdingInputSchema);
  if (!parsed.ok) return parsed.response;

  const db = getDb();
  const [account] = await db
    .select({ type: accounts.type })
    .from(accounts)
    .where(and(eq(accounts.id, id), eq(accounts.userId, user.id)))
    .limit(1);
  if (!account) return notFound("Account");
  if (account.type !== "stock") return apiError(400, "Holdings can only be added to a stock portfolio");

  // The unique index on (account, symbol) is the real guard; onConflictDoNothing turns a race into a clean 409.
  const [created] = await db
    .insert(stockHoldings)
    .values({
      userId: user.id,
      accountId: id,
      symbol: parsed.data.symbol,
      quantity: parsed.data.quantity,
      avgCost: parsed.data.avgCost,
    })
    .onConflictDoNothing()
    .returning({
      id: stockHoldings.id,
      symbol: stockHoldings.symbol,
      quantity: stockHoldings.quantity,
      avgCost: stockHoldings.avgCost,
    });
  if (!created) return apiError(409, `${parsed.data.symbol} is already in this portfolio. Edit it instead.`);

  return json({ holding: created }, 201);
});
