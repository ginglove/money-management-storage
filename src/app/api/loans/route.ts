import { asc, eq, sql } from "drizzle-orm";
import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { loans } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { json, parseBody, unauthorized, withApi } from "@/lib/http";
import { loanInputSchema } from "@/lib/validation";

const columns = {
  id: loans.id,
  borrower: loans.borrower,
  contact: loans.contact,
  amount: loans.amount,
  repaidAmount: loans.repaidAmount,
  lentOn: loans.lentOn,
  dueOn: loans.dueOn,
  remindDaysBefore: loans.remindDaysBefore,
  note: loans.note,
};

/** Every loan of the signed-in user. The client works out what is due, because "today" is the user's own date. */
export const GET = withApi(async () => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const rows = await getDb()
    .select(columns)
    .from(loans)
    .where(eq(loans.userId, user.id))
    // Nulls last: open-ended loans have no date to sort by.
    .orderBy(sql`${loans.dueOn} asc nulls last`, asc(loans.createdAt));
  return json({ loans: rows });
});

export const POST = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = await parseBody(req, loanInputSchema);
  if (!parsed.ok) return parsed.response;
  const [created] = await getDb()
    .insert(loans)
    .values({ ...parsed.data, userId: user.id })
    .returning(columns);
  return json({ loan: created }, 201);
});
