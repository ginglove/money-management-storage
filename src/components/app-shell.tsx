"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { ArrowLeftRight, ChartPie, EllipsisVertical, LayoutDashboard, LogOut, Moon, Plus, Sun, Target, Wallet, PiggyBank, Tags, Settings } from "lucide-react";
import { api } from "@/lib/client-api";
import { CurrencyContext } from "@/lib/use-currency";
import { TransactionForm } from "./transaction-form";

export type ShellUser = { id: string; name: string; email: string | null; currency: string; isGuest: boolean };

const PRIMARY_LINKS = [
  { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/accounts", label: "Accounts", icon: Wallet },
  { href: "/budgets", label: "Budgets", icon: PiggyBank },
  { href: "/goals", label: "Goals", icon: Target },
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

function isActive(pathname: string, href: string) {
  return pathname === href || (href !== "/more" && pathname.startsWith(`${href}/`));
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col gap-6 border-r border-line bg-surface p-5 lg:flex">
        <Brand />
        <nav aria-label="Main" className="grid gap-1">
          {PRIMARY_LINKS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-medium transition ${
                  active ? "bg-brand text-brand-ink" : "text-muted hover:bg-surface-2 hover:text-ink"
                }`}
              >
                <item.icon className="h-[18px] w-[18px]" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <button
          onClick={() => setAddOpen(true)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-brand/30 bg-brand/10 px-4 text-sm font-semibold text-brand hover:bg-brand/15"
        >
          <Plus className="h-4 w-4" /> New transaction
        </button>
        <div className="mt-auto grid gap-3 rounded-2xl bg-surface-2 p-4">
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
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
          <Brand compact />
          <div className="flex gap-2">
            <IconButton label={theme.dark ? "Switch to light mode" : "Switch to dark mode"} onClick={theme.toggle}>
              {theme.dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-6xl px-4 pb-32 pt-6 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
          {user.isGuest && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-line">
              <p className="text-sm">
                <span className="font-bold">You are using a guest profile.</span>{" "}
                <span className="text-muted">Create an account to keep it safe on any device.</span>
              </p>
              <Link href="/register" className="inline-flex min-h-11 items-center rounded-xl bg-brand px-4 text-sm font-bold text-brand-ink hover:brightness-110">
                Create account
              </Link>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation with centred add button */}
      <nav aria-label="Mobile" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur lg:hidden">
        <ul className="grid grid-cols-5 items-end">
          {MOBILE_TABS.slice(0, 2).map((t) => (
            <TabLink key={t.href} tab={t} active={isActive(pathname, t.href)} />
          ))}
          <li className="flex justify-center">
            <button
              onClick={() => setAddOpen(true)}
              aria-label="New transaction"
              className="-mt-7 grid h-14 w-14 place-items-center rounded-full bg-brand text-brand-ink shadow-lg shadow-brand/30 ring-4 ring-paper transition active:scale-95"
            >
              <Plus className="h-6 w-6" strokeWidth={2.4} />
            </button>
          </li>
          {MOBILE_TABS.slice(2).map((t) => (
            <TabLink key={t.href} tab={t} active={isActive(pathname, t.href)} />
          ))}
        </ul>
      </nav>

      <TransactionForm open={addOpen} onClose={() => setAddOpen(false)} currency={user.currency} />
    </div>
    </CurrencyContext.Provider>
  );
}

function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-brand-ink">
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 18V6M4 18h16" />
          <path d="M8 14l4-4 3 3 5-6" />
        </svg>
      </span>
      {!compact && <span className="display-num text-xl font-semibold tracking-tight">Ledgerly</span>}
      {compact && <span className="display-num text-lg font-semibold">Ledgerly</span>}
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
      className="grid h-10 w-10 place-items-center rounded-xl border border-line bg-surface text-muted hover:text-ink"
    >
      {children}
    </button>
  );
}

function TabLink({ tab, active }: { tab: { href: string; label: string; icon: typeof Plus }; active: boolean }) {
  return (
    <li>
      <Link
        href={tab.href}
        aria-current={active ? "page" : undefined}
        className={`mx-auto flex min-h-12 min-w-12 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] font-semibold ${
          active ? "text-brand" : "text-muted"
        }`}
      >
        <tab.icon className="h-5 w-5" />
        {tab.label}
      </Link>
    </li>
  );
}
