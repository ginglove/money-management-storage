"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRight, PiggyBank, ReceiptText, Target } from "lucide-react";
import { api, errorMessage } from "@/lib/client-api";
import { Alert } from "./ui";

const POINTS = [
  { icon: ReceiptText, title: "Log in seconds", body: "A number pad, big category icons and one tap to save.", tone: "bg-spend/15 text-spend" },
  { icon: PiggyBank, title: "Every wallet in one place", body: "Cash, bank, cards and e-wallets, with balances that always add up.", tone: "bg-income/15 text-income" },
  { icon: Target, title: "Budgets and goals", body: "See what is left this month and watch savings goals fill up.", tone: "bg-sun/25 text-sun-ink dark:text-sun" },
];

export function Welcome() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startAsGuest() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/guest", { method: "POST" });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <main className="relative min-h-dvh overflow-hidden">
      <div aria-hidden="true" className="hero-gradient absolute inset-x-0 top-0 h-[58dvh] rounded-b-[3rem]" />
      <div aria-hidden="true" className="absolute -right-20 top-40 h-64 w-64 rounded-full bg-sun/30 blur-3xl" />

      <div className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-6 pt-10 pb-8 text-white sm:max-w-xl">
        <p className="display-num flex items-center gap-2 text-xl font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-white text-brand">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
              <path d="M4 18V6M4 18h16" />
              <path d="M8 14l4-4 3 3 5-6" />
            </svg>
          </span>
          Ledgerly
        </p>

        <h1 className="display-num mt-12 text-[2.6rem] leading-[1.05] font-bold tracking-tight sm:text-6xl">
          Know where every dong goes.
        </h1>
        <p className="mt-4 max-w-sm text-lg text-white/90">
          Track spending, wallets and savings in one colourful place. No sign-up needed to start.
        </p>

        <div className="mt-8 grid gap-3">
          <button
            onClick={startAsGuest}
            disabled={busy}
            className="flex min-h-16 w-full items-center justify-between gap-3 rounded-2xl bg-white px-5 text-lg font-bold text-brand shadow-xl shadow-black/20 transition active:scale-[0.99] disabled:opacity-70"
          >
            {busy ? "Opening your ledger..." : "Start now, it is free"}
            <ArrowRight className="h-6 w-6" aria-hidden="true" />
          </button>
          <p className="px-1 text-sm text-white/85">
            You can create an account later and keep everything you add today.
          </p>
          {error && <Alert>{error}</Alert>}
        </div>

        <ul className="mt-10 grid gap-3 text-ink dark:text-ink">
          {POINTS.map((p) => (
            <li key={p.title} className="flex items-start gap-4 rounded-3xl bg-surface p-4 shadow-sm">
              <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${p.tone}`}>
                <p.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span>
                <span className="block font-bold">{p.title}</span>
                <span className="block text-sm text-muted">{p.body}</span>
              </span>
            </li>
          ))}
        </ul>

        <p className="mt-auto pt-10 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="font-bold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
