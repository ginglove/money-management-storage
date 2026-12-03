"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { todayString } from "@/lib/dates";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_FMT = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const DAY_FMT = new Intl.DateTimeFormat("en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SHORT_FMT = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function parse(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function addDays(iso: string, n: number) {
  const d = parse(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
}

/** Moves by whole months, keeping the day of month where the target month allows it. */
function addMonths(iso: string, n: number) {
  const d = parse(iso);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return toIso(d);
}

/** "3 Dec 2026" for the trigger button. */
export function formatDay(iso: string) {
  return SHORT_FMT.format(parse(iso));
}

export function DatePicker({
  id,
  label,
  value,
  onChange,
  display,
  className = "",
  icon = true,
}: {
  id?: string;
  /** Accessible name, e.g. "Date" or "From". */
  label: string;
  /** Selected day as YYYY-MM-DD. */
  value: string;
  onChange: (iso: string) => void;
  /** Text shown on the trigger; defaults to the formatted date. */
  display?: ReactNode;
  className?: string;
  icon?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cursor, setCursor] = useState(value);
  const gridRef = useRef<HTMLDivElement>(null);
  const today = todayString();

  function openPicker() {
    setCursor(value);
    setOpen(true);
  }

  function close() {
    setOpen(false);
  }

  function choose(iso: string) {
    onChange(iso);
    close();
  }

  // Put focus on the cursor day when the picker opens, and on every keyboard move.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      gridRef.current?.querySelector<HTMLButtonElement>(`[data-date="${cursor}"]`)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open, cursor]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    // Keep the sheet's own shortcuts (Enter saves, Escape closes the sheet) out of the picker.
    e.stopPropagation();
    const moves: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key in moves) {
      e.preventDefault();
      setCursor((c) => addDays(c, moves[e.key]));
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      setCursor((c) => addMonths(c, e.key === "PageUp" ? -1 : 1));
    } else if (e.key === "Enter" && e.target instanceof HTMLButtonElement && e.target.dataset.date) {
      e.preventDefault();
      choose(e.target.dataset.date);
    }
  }

  // Calendar for the month the cursor sits in.
  const first = parse(cursor);
  first.setUTCDate(1);
  const leading = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => toIso(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1)))),
  ];

  return (
    <>
      <button
        type="button"
        id={id}
        aria-haspopup="dialog"
        aria-label={`${label}: ${DAY_FMT.format(parse(value))}`}
        onClick={openPicker}
        className={`flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-semibold ${className}`}
      >
        {icon && <CalendarDays className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />}
        <span className="truncate">{display ?? formatDay(value)}</span>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[70] grid place-items-center bg-black/30 p-4 backdrop-blur-[3px]"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) close();
            }}
            onKeyDown={onKeyDown}
          >
            <div role="dialog" aria-modal="true" aria-label={label} className="glass-elevated sheet-enter w-full max-w-[340px] rounded-[28px] p-4">
              <div className="flex items-center justify-between gap-2 px-1">
                <p className="display-num text-lg font-bold" aria-live="polite">
                  {MONTH_FMT.format(first)}
                </p>
                <div className="flex gap-2">
                  <button type="button" aria-label="Previous month" onClick={() => setCursor((c) => addMonths(c, -1))} className="glass-btn grid h-11 w-11 place-items-center rounded-full text-muted hover:text-ink">
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button type="button" aria-label="Next month" onClick={() => setCursor((c) => addMonths(c, 1))} className="glass-btn grid h-11 w-11 place-items-center rounded-full text-muted hover:text-ink">
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-7 text-center text-xs font-semibold text-muted">
                {WEEKDAYS.map((w) => (
                  <span key={w} className="py-1.5">
                    {w}
                  </span>
                ))}
              </div>

              <div ref={gridRef} role="group" aria-label={MONTH_FMT.format(first)} className="grid grid-cols-7 gap-y-1">
                {cells.map((iso, i) =>
                  iso === null ? (
                    <span key={`b${i}`} aria-hidden="true" />
                  ) : (
                    <button
                      key={iso}
                      type="button"
                      data-date={iso}
                      tabIndex={iso === cursor ? 0 : -1}
                      aria-label={DAY_FMT.format(parse(iso))}
                      aria-pressed={iso === value}
                      aria-current={iso === today ? "date" : undefined}
                      onClick={() => choose(iso)}
                      className={`mx-auto grid h-11 w-11 place-items-center rounded-full text-[15px] font-semibold tabular-nums transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                        iso === value
                          ? "bg-brand text-brand-ink shadow-md"
                          : iso === today
                            ? "text-brand ring-1 ring-brand/60 hover:bg-surface-2"
                            : "text-ink hover:bg-surface-2"
                      }`}
                    >
                      {Number(iso.slice(8))}
                    </button>
                  ),
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
                <button type="button" onClick={() => choose(today)} className="min-h-11 rounded-xl px-3 text-sm font-bold text-brand hover:bg-surface-2">
                  Today
                </button>
                <button type="button" onClick={close} className="save-btn min-h-11 px-5 text-sm font-bold">
                  Done
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
