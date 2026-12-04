"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeftRight, ChartPie, EllipsisVertical, HandCoins, LayoutDashboard, LogOut, Moon, Plus, Sun, Target, Wallet, PiggyBank, Tags, Settings } from "lucide-react";
import { api } from "@/lib/client-api";
import { statusLabel } from "@/lib/loans";
import { formatMoney } from "@/lib/money";
import { showToast } from "@/lib/toast";
import { LoanRemindersContext, useLoanReminders } from "@/lib/use-loan-reminders";
import { CurrencyContext } from "@/lib/use-currency";
import { ToastHost } from "./toast-host";
import { TransactionForm } from "./transaction-form";

export type ShellUser = { id: string; name: string; email: string | null; currency: string; isGuest: boolean };

const PRIMARY_LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/loans", label: "Loans", icon: HandCoins },
  { href: "/reports", label: "Reports", icon: ChartPie },
  { href: "/categories", label: "Categories", icon: Tags },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_TABS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Activity", icon: ArrowLeftRight },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/more", label: "More", icon: EllipsisVertical },
];

// Pages reached from the More tab on phones: More stays highlighted while you are on any of them.
const MORE_PATHS = ["/accounts", "/goals", "/loans", "/reports", "/categories", "/settings"];

function isActive(pathname: string, href: string) {
  if (href === "/more") {
    return pathname === "/more" || MORE_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function useTheme() {
  const [dark, setDark] = useState(() =>
    typeof document !== "undefined" ? document.documentElement.classList.contains("dark") : false,
  );
  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      /* storage unavailable (private mode): the choice still applies for this page view */
    }
  }
  return { dark, toggle };
}

export function AppShell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const theme = useTheme();
  const loans = useLoanReminders();
  const dueCount = loans.summary.attention.length;

  // Once a day per browser session, say out loud that a loan is due. The badge and the Overview card stay up all day.
  // Only the first load of each day decides: a loan saved later must not replace its own "Loan saved" confirmation.
  const announcedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!loans.ready || announcedFor.current === loans.today) return;
    announcedFor.current = loans.today;
    if (dueCount === 0) return;
    const key = `ledgerly:loan-reminder:${loans.today}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* storage unavailable: the reminder simply shows again on the next page load */
    }
    if (pathname.startsWith("/loans")) return;
    const [first] = loans.summary.attention;
    showToast({
      tone: "reminder",
      durationMs: 8000,
      action: { label: "View", href: "/loans" },
      ...(dueCount === 1
        ? {
            title: `${first.loan.borrower}: ${statusLabel(first.status).toLowerCase()}`,
            detail: `${formatMoney(first.loan.amount - first.loan.repaidAmount, user.currency)} still owed to you`,
          }
        : {
            title: `${dueCount} loans need your attention`,
            detail: loans.summary.attention.map((a) => `${a.loan.borrower} ${statusLabel(a.status).toLowerCase()}`).join(", "),
          }),
    });
    // Runs when the loans first arrive or the day changes; `pathname` only decides whether to stay quiet.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loans.ready, loans.today]);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <CurrencyContext.Provider value={user.currency}>
    <LoanRemindersContext.Provider value={loans}>
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      {/* Desktop sidebar: a floating glass panel */}
      <aside className="glass sticky top-3 m-3 hidden h-[calc(100dvh-1.5rem)] flex-col gap-6 p-5 lg:flex">
        <Brand />
        <nav aria-label="Main" className="grid gap-1.5">
          {PRIMARY_LINKS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className="lens flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-muted transition hover:text-ink aria-[current=page]:text-ink"
              >
                <item.icon className="h-[18px] w-[18px]" />
                {item.label}
                {item.href === "/loans" && dueCount > 0 && <DueBadge count={dueCount} />}
              </Link>
            );
          })}
        </nav>
        <button
          onClick={() => setAddOpen(true)}
          className="save-btn inline-flex min-h-11 items-center justify-center gap-2 px-4 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" /> New transaction
        </button>
        <div className="glass mt-auto grid gap-3 rounded-[22px] p-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
          </div>
          <div className="flex gap-2">
            <IconButton label={theme.dark ? "Switch to light mode" : "Switch to dark mode"} onClick={theme.toggle}>
              {theme.dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
            <IconButton label="Sign out" onClick={signOut}>
              <LogOut className="h-4 w-4" />
            </IconButton>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* Mobile top bar: a floating glass pill */}
        <header className="mirror-glass sticky top-3 z-30 mx-3 mt-3 flex items-center justify-between rounded-full py-2 pl-3 pr-2 lg:hidden">
          <Brand compact />
          <div className="flex gap-2">
            <IconButton label={theme.dark ? "Switch to light mode" : "Switch to dark mode"} onClick={theme.toggle}>
              {theme.dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
          </div>
        </header>

        {/* 108px clears the floating dock; the safe-area inset is added on iPhones with a home indicator. */}
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-[calc(108px+env(safe-area-inset-bottom))] pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
          {user.isGuest && (
            <div className="glass mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
              <p className="text-sm">
                <span className="font-bold">You are using a guest profile.</span>{" "}
                <span className="text-muted">Create an account to keep it safe on any device.</span>
              </p>
              <Link href="/register" className="save-btn inline-flex min-h-11 items-center px-4 text-sm font-bold">
                Create account
              </Link>
            </div>
          )}
          {/* Capped to the content width so a wide child (a long nowrap label, a table) scrolls inside itself, never the page. */}
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)]">{children}</div>
        </main>
      </div>

      {/* Mobile tab bar: a floating glass capsule with a detached add orb */}
      <div className="fixed inset-x-3 bottom-[max(env(safe-area-inset-bottom),0.75rem)] z-40 flex items-center gap-2.5 lg:hidden">
        <nav aria-label="Mobile" className="mirror-glass flex-1 rounded-full">
          <ul className="grid h-[66px] grid-cols-4 items-center p-1.5">
            {MOBILE_TABS.map((t) => (
              <TabLink key={t.href} tab={t} active={isActive(pathname, t.href)} dueCount={t.href === "/more" ? dueCount : 0} />
            ))}
          </ul>
        </nav>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          aria-label="New transaction"
          aria-haspopup="dialog"
          className="mirror-glass grid h-[66px] w-[66px] shrink-0 place-items-center rounded-full transition active:scale-95"
        >
          <span className="glossy-orb grid h-12 w-12 place-items-center rounded-full">
            <Plus className="h-6 w-6" strokeWidth={2.6} aria-hidden="true" />
          </span>
        </button>
      </div>

      <TransactionForm open={addOpen} onClose={() => setAddOpen(false)} currency={user.currency} />
      <ToastHost />
    </div>
    </LoanRemindersContext.Provider>
    </CurrencyContext.Provider>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="save-btn grid h-9 w-9 place-items-center rounded-xl">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <path d="M4 18V6M4 18h16" />
          <path d="M8 14l4-4 3 3 5-6" />
        </svg>
      </span>
      {!compact && <span className="display-num text-xl font-bold tracking-tight">Ledgerly</span>}
      {compact && <span className="display-num text-lg font-bold">Ledgerly</span>}
    </Link>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="glass-btn grid h-11 w-11 place-items-center rounded-full text-muted hover:text-ink"
    >
      {children}
    </button>
  );
}

/** How many loans are overdue or due soon. A number, with the same meaning spelled out for screen readers. */
function DueBadge({ count }: { count: number }) {
  return (
    <span className="ml-auto grid min-h-5 min-w-5 place-items-center rounded-full bg-spend px-1.5 text-[11px] font-extrabold text-white dark:text-[#2a0b07]">
      <span aria-hidden="true">{count}</span>
      <span className="sr-only">{count === 1 ? "1 loan needs attention" : `${count} loans need attention`}</span>
    </span>
  );
}

function TabLink({ tab, active, dueCount }: { tab: { href: string; label: string; icon: typeof Plus }; active: boolean; dueCount: number }) {
  return (
    <li className="h-full">
      <Link
        href={tab.href}
        aria-current={active ? "page" : undefined}
        className="lens flex h-full min-h-12 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[11px] font-semibold text-muted aria-[current=page]:font-bold aria-[current=page]:text-[#1d4ed8] dark:aria-[current=page]:text-[#93b4ff]"
      >
        <span className="relative">
          <tab.icon className="h-5 w-5" />
          {dueCount > 0 && <span className="absolute -top-0.5 -right-1 h-2.5 w-2.5 rounded-full bg-spend ring-2 ring-[var(--surface)]" aria-hidden="true" />}
        </span>
        {tab.label}
        {dueCount > 0 && <span className="sr-only">, {dueCount === 1 ? "1 loan needs attention" : `${dueCount} loans need attention`}</span>}
      </Link>
    </li>
  );
}
