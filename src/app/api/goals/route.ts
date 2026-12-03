import { asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { goals } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, parseBody, unauthorized, withApi } from "@/lib/http";
import { goalInputSchema } from "@/lib/validation";

export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await getDb()
    .select()
    .from(goals)
    .where(eq(goals.userId, user.id))
    .orderBy(asc(goals.targetDate), asc(goals.createdAt));
  return json({ goals: rows });
});

export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, goalInputSchema);
  if (!parsed.ok) return parsed.response;
  const [created] = await getDb()
    .insert(goals)
    .values({ ...parsed.data, userId: user.id, targetDate: parsed.data.targetDate ?? null })
    .returning();
  return json({ goal: created }, 201);
});
