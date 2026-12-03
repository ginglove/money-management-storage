"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import { fromMinor, toMinor } from "@/lib/money";
import type { GoalRow } from "@/lib/types";
import { Alert, Button, Field, Input, Modal } from "./ui";

const GOAL_COLORS = ["#f5c25c", "#1f5c4b", "#4f76a8", "#d2502f", "#8e6cc2", "#2b9ab8"];

export function GoalForm({
  open,
  onClose,
  currency,
  editing,
}: {
  open: boolean;
  onClose: () => void;
  currency: string;
  editing?: GoalRow | null;
}) {
  const [name, setName] = useState("");
  const [target, setTarget] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [color, setColor] = useState(GOAL_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(editing?.name ?? "");
    setTarget(editing ? String(fromMinor(editing.targetAmount, currency)) : "");
    setTargetDate(editing?.targetDate ?? "");
    setColor(editing?.color ?? GOAL_COLORS[0]);
  }, [open, editing, currency]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const major = Number(target.replace(",", "."));
    if (!Number.isFinite(major) || major <= 0) {
      setError("Enter a target greater than zero");
      return;
    }
    setSaving(true);
    try {
      const body = {
        name,
        targetAmount: toMinor(major, currency),
        targetDate: targetDate || null,
        color,
      };
      if (editing) {
        await api(`/api/goals/${editing.id}`, { method: "PATCH", body });
      } else {
        await api("/api/goals", { method: "POST", body: { ...body, savedAmount: 0 } });
      }
      notifyDataChanged({ title: editing ? "Goal updated" : "Goal created", detail: body.name });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit goal" : "New savings goal"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <Field label="Goal" htmlFor="goal-name">
          <Input id="goal-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required placeholder="e.g. Emergency fund, Trip to Da Nang" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Target (${currency})`} htmlFor="goal-target">
            <Input id="goal-target" type="number" step="any" min="0" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} required />
          </Field>
          <Field label="Target date" htmlFor="goal-date" hint="Optional">
            <Input id="goal-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </Field>
        </div>
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Colour</legend>
          <div className="flex gap-2">
            {GOAL_COLORS.map((c) => (
              <label key={c} className="cursor-pointer">
                <input type="radio" name="goal-color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
                <span className="block h-8 w-8 rounded-full peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-checked:ring-offset-surface" style={{ backgroundColor: c }} aria-label={c} />
              </label>
            ))}
          </div>
        </fieldset>
        {error && <Alert>{error}</Alert>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving…" : editing ? "Save goal" : "Create goal"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
