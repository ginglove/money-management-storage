"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Alert, Button, Card, Field, Input, PageHeader, Select } from "@/components/ui";
import { api, errorMessage } from "@/lib/client-api";
import { SUPPORTED_CURRENCIES } from "@/lib/money";
import { useAuthCurrency } from "@/lib/use-currency";

type Me = { user: { id: string; name: string; email: string | null; currency: string; isGuest: boolean } };

export default function SettingsPage() {
  const currentCurrency = useAuthCurrency();
  const [name, setName] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [currency, setCurrency] = useState(currentCurrency);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<Me>("/api/auth/me")
      .then(({ user }) => {
        setName(user.name);
        setEmail(user.email);
        setIsGuest(user.isGuest);
        setCurrency(user.currency);
      })
      .catch((err: unknown) => setStatus({ kind: "error", text: errorMessage(err) }));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      await api("/api/auth/me", { method: "PATCH", body: { name, currency } });
      setStatus({ kind: "ok", text: "Saved. Reloading to apply your currency…" });
      window.setTimeout(() => window.location.reload(), 600);
    } catch (err) {
      setStatus({ kind: "error", text: errorMessage(err) });
      setSaving(false);
    }
  }

  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader title="Settings" subtitle="Your profile and how amounts are shown." />
      <Card>
        <form onSubmit={save} className="grid gap-5" noValidate>
          <Field label="Name" htmlFor="set-name">
            <Input id="set-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          </Field>
          {isGuest ? (
            <div className="rounded-2xl bg-surface-2 p-4 text-sm">
              <p className="font-bold">Guest profile</p>
              <p className="mt-1 text-muted">Your data is tied to this browser. Create an account to keep it on any device and after clearing cookies.</p>
              <Link href="/register" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-brand px-4 font-bold text-brand-ink">
                Create account
              </Link>
            </div>
          ) : (
            <Field label="Email" htmlFor="set-email" hint="Email changes are not supported yet">
              <Input id="set-email" value={email ?? ""} disabled readOnly />
            </Field>
          )}
          <Field
            label="Main currency"
            htmlFor="set-currency"
            hint="Amounts are stored as exact minor units. Changing currency re-displays existing amounts in the new currency, so set it once."
          >
            <Select id="set-currency" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {SUPPORTED_CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          {status && <Alert>{status.text}</Alert>}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save settings"}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
