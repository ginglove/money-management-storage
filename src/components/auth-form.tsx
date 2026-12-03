"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { Alert, Button, Field, Input, Select, Card } from "./ui";
import { SUPPORTED_CURRENCIES } from "@/lib/money";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState("VND");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const isRegister = mode === "register";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api(isRegister ? "/api/auth/register" : "/api/auth/login", {
        method: "POST",
        body: isRegister ? { name, email, password, currency } : { email, password },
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
        <p className="display-num text-lg font-semibold text-forest">Ledgerly</p>
        <h1 className="display-num mt-2 text-3xl font-semibold tracking-tight">
          {isRegister ? "Start your ledger" : "Welcome back"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {isRegister ? "Create an account to track every dong, dollar and goal." : "Sign in to see where your money went."}
        </p>
      </div>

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
        {isRegister && (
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

        {error && <Alert>{error}</Alert>}

        <Button type="submit" disabled={loading} className="mt-2 w-full">
          {loading ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {isRegister ? "Already have an account? " : "New here? "}
        <Link href={isRegister ? "/login" : "/register"} className="font-semibold text-forest hover:underline">
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </Card>
  );
}
