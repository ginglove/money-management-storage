import { asc, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, parseBody, unauthorized, withApi } from "@/lib/http";
import { categoryInputSchema } from "@/lib/validation";

export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await getDb()
    .select()
    .from(categories)
    .where(eq(categories.userId, user.id))
    .orderBy(asc(categories.kind), asc(categories.name));
  return json({ categories: rows });
});

export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, categoryInputSchema);
  if (!parsed.ok) return parsed.response;
  const [created] = await getDb()
    .insert(categories)
    .values({ ...parsed.data, userId: user.id })
    .returning();
  return json({ category: created }, 201);
});
