import { describe, expect, it } from "vitest";
import { daysBetween, loanStatus, needsAttention, outstanding, sortLoans, statusLabel, summarizeLoans, type LoanRow } from "./loans";

const TODAY = "2026-12-04";

function loan(over: Partial<LoanRow> = {}): LoanRow {
  return {
    id: "l1",
    borrower: "Minh",
    contact: "",
    amount: 1_000_000,
    repaidAmount: 0,
    lentOn: "2026-11-01",
    dueOn: "2026-12-20",
    remindDaysBefore: 3,
    note: "",
    accountId: null,
    accountName: null,
    payments: [],
    ...over,
  };
}

describe("daysBetween", () => {
  it("counts whole calendar days, forwards and backwards", () => {
    expect(daysBetween("2026-12-04", "2026-12-04")).toBe(0);
    expect(daysBetween("2026-12-04", "2026-12-07")).toBe(3);
    expect(daysBetween("2026-12-04", "2026-12-01")).toBe(-3);
  });

  it("crosses month, year and leap-day boundaries", () => {
    expect(daysBetween("2026-12-30", "2027-01-02")).toBe(3);
    expect(daysBetween("2028-02-28", "2028-03-01")).toBe(2);
  });
});

describe("loanStatus", () => {
  it("is settled once fully repaid, whatever the date", () => {
    expect(loanStatus(loan({ repaidAmount: 1_000_000, dueOn: "2026-01-01" }), TODAY).kind).toBe("settled");
  });

  it("is open-ended with no due date", () => {
    expect(loanStatus(loan({ dueOn: null }), TODAY)).toEqual({ kind: "open-ended", daysLeft: null });
  });

  it("is overdue the day after the due date", () => {
    expect(loanStatus(loan({ dueOn: "2026-12-03" }), TODAY)).toEqual({ kind: "overdue", daysLeft: -1 });
  });

  it("is due today on the due date", () => {
    expect(loanStatus(loan({ dueOn: TODAY }), TODAY)).toEqual({ kind: "due-today", daysLeft: 0 });
  });

  it("starts reminding exactly remindDaysBefore days ahead", () => {
    expect(loanStatus(loan({ dueOn: "2026-12-07", remindDaysBefore: 3 }), TODAY).kind).toBe("due-soon");
    expect(loanStatus(loan({ dueOn: "2026-12-08", remindDaysBefore: 3 }), TODAY).kind).toBe("upcoming");
  });

  it("does not remind early when the lead time is zero", () => {
    expect(loanStatus(loan({ dueOn: "2026-12-05", remindDaysBefore: 0 }), TODAY).kind).toBe("upcoming");
    expect(loanStatus(loan({ dueOn: TODAY, remindDaysBefore: 0 }), TODAY).kind).toBe("due-today");
  });

  it("a part payment keeps the loan open", () => {
    const l = loan({ repaidAmount: 400_000, dueOn: "2026-12-03" });
    expect(outstanding(l)).toBe(600_000);
    expect(loanStatus(l, TODAY).kind).toBe("overdue");
  });
});

describe("statusLabel", () => {
  it("words each state for a person", () => {
    expect(statusLabel({ kind: "overdue", daysLeft: -1 })).toBe("1 day overdue");
    expect(statusLabel({ kind: "overdue", daysLeft: -5 })).toBe("5 days overdue");
    expect(statusLabel({ kind: "due-today", daysLeft: 0 })).toBe("Due today");
    expect(statusLabel({ kind: "due-soon", daysLeft: 1 })).toBe("Due tomorrow");
    expect(statusLabel({ kind: "due-soon", daysLeft: 3 })).toBe("Due in 3 days");
    expect(statusLabel({ kind: "settled", daysLeft: null })).toBe("Paid back");
  });
});

describe("needsAttention", () => {
  it("raises a reminder only for overdue, due today and due soon", () => {
    expect(["overdue", "due-today", "due-soon"].every((k) => needsAttention(k as never))).toBe(true);
    expect(["upcoming", "open-ended", "settled"].some((k) => needsAttention(k as never))).toBe(false);
  });
});

describe("sortLoans and summarizeLoans", () => {
  const overdueLong = loan({ id: "a", borrower: "An", dueOn: "2026-11-20" });
  const overdueShort = loan({ id: "b", borrower: "Binh", dueOn: "2026-12-02" });
  const today = loan({ id: "c", borrower: "Chi", dueOn: TODAY });
  const soon = loan({ id: "d", borrower: "Dung", dueOn: "2026-12-06" });
  const later = loan({ id: "e", borrower: "Em", dueOn: "2027-01-15" });
  const open = loan({ id: "f", borrower: "Phu", dueOn: null });
  const paid = loan({ id: "g", borrower: "Giang", repaidAmount: 1_000_000 });

  it("puts the most urgent first and settled last", () => {
    const sorted = sortLoans([paid, open, later, soon, today, overdueShort, overdueLong], TODAY).map((l) => l.id);
    expect(sorted).toEqual(["a", "b", "c", "d", "e", "f", "g"]);
  });

  it("totals what is still owed and lists what needs a reminder", () => {
    const s = summarizeLoans([paid, open, later, soon, today, overdueShort, overdueLong], TODAY);
    expect(s.openCount).toBe(6);
    expect(s.outstanding).toBe(6_000_000);
    expect(s.overdueCount).toBe(2);
    expect(s.attention.map((x) => x.loan.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("is empty and zero with no loans", () => {
    expect(summarizeLoans([], TODAY)).toEqual({ outstanding: 0, openCount: 0, overdueCount: 0, attention: [] });
  });
});
