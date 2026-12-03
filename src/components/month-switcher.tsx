"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatMonthLabel, monthOf, shiftMonth } from "@/lib/dates";

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  const isCurrent = month === monthOf();
  return (
    <div className="inline-flex items-center gap-1 rounded-2xl border border-line bg-surface p-1">
      <button
        type="button"
        aria-label="Previous month"
        onClick={() => onChange(shiftMonth(month, -1))}
        className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="min-w-40 text-center">
        <p className="text-sm font-semibold" aria-live="polite">
          {formatMonthLabel(month)}
        </p>
        {!isCurrent && (
          <button type="button" onClick={() => onChange(monthOf())} className="text-xs font-medium text-forest hover:underline">
            Back to this month
          </button>
        )}
      </div>
      <button
        type="button"
        aria-label="Next month"
        onClick={() => onChange(shiftMonth(month, 1))}
        className="grid h-10 w-10 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>
  );
}
