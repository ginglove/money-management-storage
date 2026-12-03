import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { stockHoldings } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { holdingUpdateSchema, idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string; holdingId: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id, holdingId } = await params;
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(holdingId).success) return apiError(400, "Invalid id");

  const parsed = await parseBody(req, holdingUpdateSchema);
  if (!parsed.ok) return parsed.response;

  const [updated] = await getDb()
    .update(stockHoldings)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(
      and(
        eq(stockHoldings.id, holdingId),
        eq(stockHoldings.accountId, id),
        eq(stockHoldings.userId, user.id),
      ),
    )
    .returning({
      id: stockHoldings.id,
      symbol: stockHoldings.symbol,
      quantity: stockHoldings.quantity,
      avgCost: stockHoldings.avgCost,
    });
  if (!updated) return notFound("Holding");
  return json({ holding: updated });
});

export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id, holdingId } = await params;
  if (!idSchema.safeParse(id).success || !idSchema.safeParse(holdingId).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(stockHoldings)
    .where(
      and(
        eq(stockHoldings.id, holdingId),
        eq(stockHoldings.accountId, id),
        eq(stockHoldings.userId, user.id),
      ),
    )
    .returning({ id: stockHoldings.id });
  if (deleted.length === 0) return notFound("Holding");
  return json({ ok: true });
});
