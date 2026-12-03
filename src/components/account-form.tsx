"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { fromMinor, toMinor } from "@/lib/money";
import { ACCOUNT_TYPE_LABELS } from "@/lib/defaults";
import { findBank } from "@/lib/banks";
import type { AccountRow } from "@/lib/types";
import { Alert, Button, Field, Input, Modal, Select } from "./ui";
import { ACCOUNT_ICON_CHOICES, getIcon } from "./icons";
import { BankBadge } from "./bank-badge";

const ACCOUNT_COLORS = ["#1f5c4b", "#4f76a8", "#e0a020", "#d2502f", "#8e6cc2", "#2b9ab8", "#c2577a", "#6b8f2e"];

function iconLabel(key: string) {
  return key.replace(/-/g, " ");
}

export function AccountForm({
  open,
  onClose,
  currency,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  editing?: AccountRow | null;
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountRow["type"]>("bank");
  const [initial, setInitial] = useState("0");
  const [color, setColor] = useState(ACCOUNT_COLORS[0]);
  const [icon, setIcon] = useState("wallet");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(editing?.name ?? "");
    setType(editing?.type ?? "bank");
    setInitial(editing ? String(fromMinor(editing.initialBalance, currency)) : "0");
    setColor(editing?.color ?? ACCOUNT_COLORS[0]);
    setIcon(editing?.icon ?? "wallet");
  }, [open, editing, currency]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const major = Number(initial.replace(",", "."));
    if (!Number.isFinite(major)) {
      setError("Opening balance must be a number");
      return;
    }
    setSaving(true);
    try {
      const body = { name, type, initialBalance: toMinor(major, currency), color, icon };
      if (editing) await api(`/api/accounts/${editing.id}`, { method: "PATCH", body });
      else await api("/api/accounts", { method: "POST", body });
      notifyDataChanged({ title: editing ? "Wallet updated" : "Wallet created", detail: name });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const Icon = getIcon(icon);
  const bank = findBank(name);

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit account" : "New account"}>
      <form onSubmit={submit} className="grid gap-5" noValidate>
        {/* Live preview: exactly what the account card and wallet picker will show. */}
        <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          <BankBadge
            name={name}
            color={color}
            size={44}
            fallback={
              <span
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl"
                style={{ backgroundColor: `color-mix(in srgb, ${color} 18%, transparent)`, color }}
                aria-hidden="true"
              >
                <Icon className="h-5 w-5" strokeWidth={2.1} />
              </span>
            }
          />
          <div className="min-w-0">
            <p className="truncate font-semibold">{name.trim() || "New account"}</p>
            <p className="truncate text-xs text-muted">
              {bank ? `Logo: ${bank.name}` : "Shown with the icon you pick below"}
            </p>
          </div>
        </div>

        <Field label="Account name" htmlFor="acc-name" hint="Name a Vietnamese bank (e.g. Vietcombank, MoMo) to show its logo">
          <Input id="acc-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="e.g. Vietcombank, Wallet" />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type" htmlFor="acc-type">
            <Select id="acc-type" value={type} onChange={(e) => setType(e.target.value as AccountRow["type"])}>
              {Object.entries(ACCOUNT_TYPE_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={`Opening balance (${currency})`} htmlFor="acc-initial" hint="Negative for debt">
            <Input id="acc-initial" type="number" step="any" inputMode="decimal" value={initial} onChange={(e) => setInitial(e.target.value)} />
          </Field>
        </div>

        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Icon</legend>
          <div role="radiogroup" aria-label="Icon" className="grid grid-cols-5 gap-2 sm:grid-cols-10">
            {ACCOUNT_ICON_CHOICES.map((key) => {
              const ChoiceIcon = getIcon(key);
              const selected = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={iconLabel(key)}
                  title={iconLabel(key)}
                  onClick={() => setIcon(key)}
                  className="grid h-11 w-full place-items-center rounded-xl transition focus-visible:outline-2 focus-visible:outline-offset-2"
                  style={{
                    backgroundColor: selected ? `color-mix(in srgb, ${color} 22%, transparent)` : "var(--surface-2)",
                    color: selected ? color : "var(--muted)",
                    boxShadow: selected ? `inset 0 0 0 2px ${color}` : undefined,
                  }}
                >
                  <ChoiceIcon className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Colour</legend>
          <div className="flex flex-wrap gap-1">
            {ACCOUNT_COLORS.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="acc-color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
                <span className="grid h-11 w-11 place-items-center rounded-full peer-focus-visible:ring-2 peer-focus-visible:ring-ink">
                  <span
                    className="block h-8 w-8 rounded-full ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-ink"
                    style={{ backgroundColor: c }}
                    aria-label={c}
                  />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save account" : "Create account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
