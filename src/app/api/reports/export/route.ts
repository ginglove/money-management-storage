import { z } from "zod";
import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { DATE_REGEX } from "@/lib/dates";
import { apiError, parseSearch, unauthorized, withApi } from "@/lib/http";
import { transactionRows } from "@/lib/queries";
import { fromMinor } from "@/lib/money";

const rangeSchema = z.object({
  from: z.string().regex(DATE_REGEX, "from must be YYYY-MM-DD"),
  to: z.string().regex(DATE_REGEX, "to must be YYYY-MM-DD"),
});

/** Prevents spreadsheet formula injection (cells starting with = + - @). */
function csvCell(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export const GET = withApi(async (req: NextRequest) => {
  const user = await getCurrentUser();
  if (!user) return unauthorized();
  const parsed = parseSearch(req, rangeSchema);
  if (!parsed.ok) return parsed.response;
  const { from, to } = parsed.data;
  if (from === undefined || to === undefined) return apiError(400, "from and to are required");
  if (from > to) return apiError(400, "'from' must be on or before 'to'");

  const rows = await transactionRows(user.id, { from, to }, 10000, 0);
  const header = ["date", "type", "amount", "currency", "account", "to_account", "category", "note"];
  const lines = [header.join(",")];
  for (const r of rows.reverse()) {
    const signed = r.type === "expense" ? -r.amount : r.amount;
    lines.push(
      [
        csvCell(r.occurredOn),
        csvCell(r.type),
        csvCell(fromMinor(signed, user.currency)),
        csvCell(user.currency),
        csvCell(r.accountName),
        csvCell(r.toAccountName),
        csvCell(r.categoryName ?? ""),
        csvCell(r.note),
      ].join(","),
    );
  }

  return new Response(lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="transactions-${from}-to-${to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
});
