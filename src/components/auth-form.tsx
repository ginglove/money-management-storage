"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { Alert, Button, Field, Input, Select, Card } from "./ui";
import { SUPPORTED_CURRENCIES } from "@/lib/money";

export function AuthForm({ mode, guestName = null }: { mode: "login" | "register"; guestName?: string | null }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState("VND");
  const [remember, setRemember] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";
  const isUpgrade = isRegister && guestName !== null;
  const showDemo = !isRegister && process.env.NEXT_PUBLIC_DEMO_MODE === "1";

  function fillDemo() {
    setEmail("demo@ledgerly.app");
    setPassword("demo-password");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (isRegister && !acceptPrivacy) {
      setError("Read and accept the privacy policy to create an account");
      return;
    }
    setLoading(true);
    try {
      await api(isRegister ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        body: isRegister
          ? { name, email, password, currency, acceptPrivacy }
          : { email, password, remember },
      });
      router.replace("/dashboard");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <Card className="p-7 sm:p-8">
      <div className="mb-6">
        <p className="display-num text-lg font-semibold text-brand">Ledgerly</p>
        <h1 className="display-num mt-2 text-3xl font-bold tracking-tight">
          {isUpgrade ? "Save your ledger" : isRegister ? "Create your account" : "Welcome back"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {isUpgrade
            ? "Your transactions move into this account, so nothing is lost."
            : isRegister
              ? "Keep your money in sync on every device."
              : "Sign in to see where your money went."}
        </p>
      </div>

      {showDemo && (
        <div className="mb-5 flex items-center justify-between gap-3 rounded-2xl bg-surface-2 px-4 py-3 text-sm">
          <span className="text-muted">
            Demo mode: <span className="font-mono text-ink">demo@ledgerly.app</span>
          </span>
          <Button type="button" variant="secondary" className="min-h-9 px-3 text-xs" onClick={fillDemo}>
            Fill demo login
          </Button>
        </div>
      )}

      <form onSubmit={submit} className="grid gap-4" noValidate>
        {isRegister && (
          <Field label="Your name" htmlFor="name">
            <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
          </Field>
        )}
        <Field label="Email" htmlFor="email">
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </Field>
        <Field label="Password" htmlFor="password" hint={isRegister ? "At least 8 characters" : undefined}>
          <Input
            id="password"
            type="password"
            autoComplete={isRegister ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={isRegister ? 8 : undefined}
          />
        </Field>
        {!isRegister && (
          <label className="-my-1 flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            />
            <span>
              <span className="font-medium">Remember me</span>
              <span className="block text-xs text-muted">
                Stay signed in on this device for 30 days. Leave it unchecked on a shared computer.
              </span>
            </span>
          </label>
        )}
        {isRegister && !isUpgrade && (
          <Field label="Main currency" htmlFor="currency" hint="Used for all amounts. You can change it later in Settings.">
            <Select id="currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
        )}

        {isRegister && (
          <label className="-my-1 flex min-h-11 cursor-pointer items-start gap-3 py-1 text-sm">
            <input
              type="checkbox"
              checked={acceptPrivacy}
              onChange={(e) => setAcceptPrivacy(e.target.checked)}
              required
              aria-describedby="privacy-note"
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            />
            <span id="privacy-note">
              I have read and agree to the{" "}
              <Link href="/privacy" target="_blank" rel="noopener" className="font-semibold text-brand hover:underline">
                privacy policy
              </Link>
              .
            </span>
          </label>
        )}

        {error && <Alert>{error}</Alert>}

        <Button type="submit" disabled={loading} className="mt-2 w-full">
          {loading ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {isRegister ? "Already have an account? " : "New here? "}
        <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-brand hover:underline">
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </Card>
  );
}
