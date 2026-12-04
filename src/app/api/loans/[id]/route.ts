import { and, eq } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { loans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { apiError, json, notFound, parseBody, unauthorized, withApi } from "@/lib/http";
import { idSchema, loanProblem, loanUpdateSchema } from "@/lib/validation";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withApi<Ctx>(async (req: NextRequest, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const [existing] = await getDb()
    .select()
    .from(loans)
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)))
    .limit(1);
  if (!existing) return notFound("Loan");

  const parsed = await parseBody(req, loanUpdateSchema);
  if (!parsed.ok) return parsed.response;
  if (Object.keys(parsed.data).length === 0) return apiError(400, "Nothing to update");

  // The cross-field rules must hold for the merged row, not just for the fields that were sent.
  const merged = {
    amount: parsed.data.amount ?? existing.amount,
    repaidAmount: parsed.data.repaidAmount ?? existing.repaidAmount,
    lentOn: parsed.data.lentOn ?? existing.lentOn,
    dueOn: parsed.data.dueOn === undefined ? existing.dueOn : parsed.data.dueOn,
  };
  const problem = loanProblem(merged);
  if (problem) return apiError(400, problem.message, [problem]);

  const [updated] = await getDb()
    .update(loans)
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)))
    .returning({
      id: loans.id,
      borrower: loans.borrower,
      contact: loans.contact,
      amount: loans.amount,
      repaidAmount: loans.repaidAmount,
      lentOn: loans.lentOn,
      dueOn: loans.dueOn,
      remindDaysBefore: loans.remindDaysBefore,
      note: loans.note,
    });
  return json({ loan: updated });
});

export const DELETE = withApi<Ctx>(async (_req, { params }) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const { id } = await params;
  if (!idSchema.safeParse(id).success) return apiError(400, "Invalid id");

  const deleted = await getDb()
    .delete(loans)
    .where(and(eq(loans.id, id), eq(loans.userId, user.id)))
    .returning({ id: loans.id });
  if (deleted.length === 0) return notFound("Loan");
  return json({ ok: true });
});
