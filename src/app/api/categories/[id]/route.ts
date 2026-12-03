import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { categories } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { categoryInputSchema, idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const parsed = await parseBody(req, categoryInputSchema.partial());
  if (!parsed.ok) return parsed.response;
  if (Object.keys(parsed.data).length === 0) return apiError(400, "Nothing to update");

  const [updated] = await getDb()
    .update(categories)
    .set(parsed.data)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)))
    .returning();
  if (!updated) return notFound("Category");
  return json({ category: updated });
});

export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  // Transactions keep their history (category becomes "none"); budgets are removed.
  const deleted = await getDb()
    .delete(categories)
    .where(and(eq(categories.id, id), eq(categories.userId, user.id)))
    .returning({ id: categories.id });
  if (deleted.length === 0) return notFound("Category");
  return json({ ok: true });
});
