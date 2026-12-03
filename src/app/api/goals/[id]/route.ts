import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { goals } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { goalUpdateSchema, idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const [existing] = await getDb()
    .select()
    .from(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
    .limit(1);
  if (!existing) return notFound("Goal");

  const parsed = await parseBody(req, goalUpdateSchema);
  if (!parsed.ok) return parsed.response;
  if (Object.keys(parsed.data).length === 0) return apiError(400, "Nothing to update");

  const targetAmount = parsed.data.targetAmount ?? existing.targetAmount;
  const savedAmount = parsed.data.savedAmount ?? existing.savedAmount;
  if (savedAmount > targetAmount) return apiError(400, "Saved amount cannot exceed the target");

  const [updated] = await getDb()
    .update(goals)
    .set({ ...parsed.data, targetAmount, savedAmount })
    .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
    .returning();
  return json({ goal: updated });
});

export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(goals)
    .where(and(eq(goals.id, id), eq(goals.userId, user.id)))
    .returning({ id: goals.id });
  if (deleted.length === 0) return notFound("Goal");
  return json({ ok: true });
});
