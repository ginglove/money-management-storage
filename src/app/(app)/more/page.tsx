"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChartPie, ChevronRight, HandCoins, LogOut, Settings, Tags, Target, Wallet } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { api } from "@/lib/client-api";
import { useLoanRemindersContext } from "@/lib/use-loan-reminders";

const LINKS = [
  { href: "/accounts", label: "Accounts", icon: Wallet, hint: "Wallets, banks and cards" },
  { href: "/goals", label: "Goals", icon: Target, hint: "Savings targets" },
  { href: "/loans", label: "Loans", icon: HandCoins, hint: "Money you have lent" },
  { href: "/reports", label: "Reports", icon: ChartPie, hint: "Breakdowns and CSV export" },
  { href: "/categories", label: "Categories", icon: Tags, hint: "Spending and income types" },
  { href: "/settings", label: "Settings", icon: Settings, hint: "Profile and currency" },
];

export default function MorePage() {
  const router = useRouter();
  const dueCount = useLoanRemindersContext().summary.attention.length;

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      router.replace("/login");
      router.refresh();
    }
  }

  return (
    <div className="grid max-w-xl gap-6">
      <PageHeader title="More" />
      <ul className="overflow-hidden rounded-3xl border border-line bg-surface divide-y divide-line">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex min-h-16 items-center gap-4 px-5 py-4 hover:bg-surface-2">
              <l.icon className="h-5 w-5 text-brand" />
              <span className="flex-1">
                <span className="block font-semibold">{l.label}</span>
                <span className="block text-xs text-muted">{l.hint}</span>
              </span>
              {l.href === "/loans" && dueCount > 0 && (
                <span className="rounded-full bg-danger-bg px-2.5 py-1 text-xs font-bold text-spend">{dueCount === 1 ? "1 due" : `${dueCount} due`}</span>
              )}
              <ChevronRight className="h-4 w-4 text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      <button onClick={signOut} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl border border-line bg-surface font-semibold text-spend hover:bg-surface-2">
        <LogOut className="h-4 w-4" /> Sign out
      </button>
    </div>
  );
}
