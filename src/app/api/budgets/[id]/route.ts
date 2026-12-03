import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { budgets } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, unauthorized, withApi } from "@/lib/http";
import { idSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const DELETE = withApi<Ctx>(async (_req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(budgets)
    .where(and(eq(budgets.id, id), eq(budgets.userId, user.id)))
    .returning({ id: budgets.id });
  if (deleted.length === 0) return notFound("Budget");
  return json({ ok: true });
});
