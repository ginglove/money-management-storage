"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "./client-api";
import { useLoader } from "./data-events";
import { todayString } from "./dates";
import { summarizeLoans, type LoanRow, type LoanSummary } from "./loans";

export type LoanReminders = {
  loans: LoanRow[];
  summary: LoanSummary;
  /** The user's local date the summary was worked out for. */
  today: string;
  /** False until the first fetch finishes, so callers can tell "no loans" from "not loaded". */
  ready: boolean;
};

const EMPTY: LoanSummary = { outstanding: 0, openCount: 0, overdueCount: 0, attention: [] };

export const LoanRemindersContext = createContext<LoanReminders>({ loans: [], summary: EMPTY, today: "", ready: false });

/** The shared reminder state. Provided once by the app shell, so every page reads the same single fetch. */
export function useLoanRemindersContext(): LoanReminders {
  return useContext(LoanRemindersContext);
}

/** Today's local date, refreshed when the tab is shown again, so a page left open overnight rolls over. */
function useToday(): string {
  const [today, setToday] = useState(() => todayString());
  useEffect(() => {
    const refresh = () => setToday(todayString());
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, []);
  return today;
}

/** Loads the user's loans and works out which ones need a reminder today. Used once, by the app shell. */
export function useLoanReminders(): LoanReminders {
  const load = useCallback(() => api<{ loans: LoanRow[] }>("/api/loans"), []);
  const { data } = useLoader(load);
  const today = useToday();
  return useMemo(() => {
    const loans = data?.loans ?? [];
    return { loans, summary: summarizeLoans(loans, today), today, ready: data !== undefined };
  }, [data, today]);
}
