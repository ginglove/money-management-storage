import { BellRing, CalendarClock, Check, TriangleAlert } from "lucide-react";
import { statusLabel, type LoanStatus, type LoanStatusKind } from "@/lib/loans";

const TONE: Record<LoanStatusKind, string> = {
  overdue: "bg-danger-bg text-spend",
  "due-today": "bg-sun/30 text-ink",
  "due-soon": "bg-sun/25 text-ink",
  upcoming: "bg-surface-2 text-muted",
  "open-ended": "bg-surface-2 text-muted",
  settled: "bg-income/15 text-income",
};

function StatusIcon({ kind }: { kind: LoanStatusKind }) {
  const cls = "h-3.5 w-3.5 shrink-0";
  if (kind === "overdue") return <TriangleAlert className={cls} aria-hidden="true" />;
  if (kind === "due-today" || kind === "due-soon") return <BellRing className={cls} aria-hidden="true" />;
  if (kind === "settled") return <Check className={cls} strokeWidth={3} aria-hidden="true" />;
  return <CalendarClock className={cls} aria-hidden="true" />;
}

/** The loan's state in words and an icon, so it never depends on colour alone. */
export function LoanStatusPill({ status }: { status: LoanStatus }) {
  return (
    <span className={`inline-flex min-h-7 items-center gap-1.5 rounded-full px-2.5 text-xs font-bold ${TONE[status.kind]}`}>
      <StatusIcon kind={status.kind} />
      {statusLabel(status)}
    </span>
  );
}
