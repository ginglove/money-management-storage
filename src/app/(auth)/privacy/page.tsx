import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { PRIVACY_POLICY_VERSION } from "@/lib/privacy";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <Card className="p-7 sm:p-8">
      <p className="display-num text-lg font-semibold text-brand">Ledgerly</p>
      <h1 className="display-num mt-2 text-3xl font-bold tracking-tight">Privacy policy</h1>
      <p className="mt-1 text-sm text-muted">Version {PRIVACY_POLICY_VERSION}</p>

      <div className="mt-6 grid gap-6 text-[15px] leading-relaxed">
        <section className="grid gap-2">
          <h2 className="font-semibold">What we store</h2>
          <p>
            To create an account we store your name, email address and main currency. Your password is never stored in
            plain text; only a salted bcrypt hash is kept.
          </p>
          <p>
            Your ledger is stored too: accounts and their opening balances, transactions with amounts, dates and notes,
            categories, budgets, savings goals, and any stock holdings you enter (ticker symbol, number of shares and
            average cost).
          </p>
          <p>
            If you note a loan you made to someone, we store what you enter about it: the borrower&apos;s name, an
            optional phone number or messenger name, the amount, the dates and a note. That is information about another
            person, so enter only what you need to remember the loan. It is used only to show your own loans and reminders
            to you. Nothing is sent to the borrower.
          </p>
        </section>

        <section className="grid gap-2">
          <h2 className="font-semibold">Why we use it</h2>
          <p>Only to run Ledgerly for you: signing you in, showing your balances and reports, and keeping your data in sync across your devices.</p>
          <p>We do not sell your data, and we do not use it for advertising.</p>
        </section>

        <section className="grid gap-2">
          <h2 className="font-semibold">Cookies</h2>
          <p>
            Ledgerly sets one essential cookie, <span className="font-mono text-[13px]">mm_session</span>, which keeps you
            signed in. It is httpOnly, so scripts in the page cannot read it. It is not used for tracking. We do not use
            analytics or advertising cookies.
          </p>
          <p>
            If you tick &quot;Remember me&quot; when signing in, the cookie stays on that device for 30 days. Otherwise it is
            removed when the browser closes and the sign-in expires after 12 hours.
          </p>
        </section>

        <section className="grid gap-2">
          <h2 className="font-semibold">Stock prices</h2>
          <p>
            The stock wallet shows the latest price of each symbol you hold. To get it, our server requests that symbol
            from VNDirect&apos;s public market data. Only the ticker symbol is sent: not your name, email, holdings or
            balances. We do not have access to any brokerage account, and we never ask for your brokerage password.
          </p>
        </section>

        <section className="grid gap-2">
          <h2 className="font-semibold">Who processes your data</h2>
          <p>
            Your data is stored in a managed Postgres database (Neon) and the app runs on Vercel. These providers process
            it only to host Ledgerly.
          </p>
        </section>

        <section className="grid gap-2">
          <h2 className="font-semibold">Your choices</h2>
          <p>
            You can edit or delete any account, transaction, budget, goal or holding inside the app. To ask for a copy
            of your data or for your account to be deleted, contact the operator of this Ledgerly instance.
          </p>
        </section>

        <section className="grid gap-2">
          <h2 className="font-semibold">Changes to this policy</h2>
          <p>
            When this policy changes, its version changes too. The version you accepted is recorded with your account.
          </p>
        </section>
      </div>

      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/register" className="font-semibold text-brand hover:underline">
          Back to create an account
        </Link>
      </p>
    </Card>
  );
}
