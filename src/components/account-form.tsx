"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { fromMinor, toMinor } from "@/lib/money";
import { ACCOUNT_TYPE_LABELS } from "@/lib/defaults";
import type { AccountRow } from "@/lib/types";
import { Alert, Button, Field, Input, Modal, Select } from "./ui";

const ACCOUNT_COLORS = ["#1f5c4b", "#4f76a8", "#e0a020", "#d2502f", "#8e6cc2", "#2b9ab8", "#c2577a", "#6b8f2e"];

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
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(editing?.name ?? "");
    setType(editing?.type ?? "bank");
    setInitial(editing ? String(fromMinor(editing.initialBalance, currency)) : "0");
    setColor(editing?.color ?? ACCOUNT_COLORS[0]);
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
      const body = { name, type, initialBalance: toMinor(major, currency), color, icon: "wallet" };
      if (editing) await api(`/api/accounts/${editing.id}`, { method: "PATCH", body });
      else await api("/api/accounts", { method: "POST", body });
      notifyDataChanged();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit account" : "New account"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Account name" htmlFor="acc-name">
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
          <legend className="text-sm font-medium">Colour</legend>
          <div className="flex flex-wrap gap-2">
            {ACCOUNT_COLORS.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="acc-color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
                <span
                  className="block h-9 w-9 rounded-full ring-offset-2 ring-offset-surface peer-checked:ring-2 peer-checked:ring-ink peer-focus-visible:ring-2"
                  style={{ backgroundColor: c }}
                  aria-label={c}
                />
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
