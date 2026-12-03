"use client";

import { useCallback, useState } from "react";
import { PiggyBank, Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Button, Card, EmptyState, Field, Input, PageHeader, Spinner } from "@/components/ui";
import { GoalForm } from "@/components/goal-form";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged, useLoader } from "@/lib/data-events";
import { formatMoney, toMinor } from "@/lib/money";
import { useAuthCurrency } from "@/lib/use-currency";
import type { GoalRow } from "@/lib/types";

export default function GoalsPage() {
  const currency = useAuthCurrency();
  const load = useCallback(() => api<{ goals: GoalRow[] }>("/api/goals"), []);
  const { data, error, loading } = useLoader(load);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GoalRow | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function remove(g: GoalRow) {
    if (!window.confirm(`Delete the goal "${g.name}"?`)) return;
    try {
      await api(`/api/goals/${g.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Goal deleted", detail: g.name });
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (loading && !data) return <Spinner label="Loading goals" />;
  if (error) return <Alert>{error}</Alert>;
  const goals = data?.goals ?? [];

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Savings goals"
        subtitle="Set a target and log what you have set aside."
        action={
          <Button onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="h-4 w-4" /> New goal
          </Button>
        }
      />
      {actionError && <Alert>{actionError}</Alert>}

      {goals.length === 0 ? (
        <EmptyState title="No goals yet" body="A holiday, a new laptop or an emergency fund: give it a number and watch it fill." action={<Button onClick={() => setFormOpen(true)}>Create a goal</Button>} />
      ) : (
        <ul className="grid gap-5 md:grid-cols-2">
          {goals.map((g) => (
            <GoalCard
              key={g.id}
              goal={g}
              currency={currency}
              onEdit={() => { setEditing(g); setFormOpen(true); }}
              onDelete={() => remove(g)}
              onError={setActionError}
            />
          ))}
        </ul>
      )}

      <GoalForm open={formOpen} onClose={() => setFormOpen(false)} currency={currency} editing={editing} />
    </div>
  );
}

function GoalCard({
  goal,
  currency,
  onEdit,
  onDelete,
  onError,
}: {
  goal: GoalRow;
  currency: string;
  onEdit: () => void;
  onDelete: () => void;
  onError: (m: string | null) => void;
}) {
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const pct = goal.targetAmount ? Math.min(100, Math.round((goal.savedAmount / goal.targetAmount) * 100)) : 0;
  const remaining = Math.max(0, goal.targetAmount - goal.savedAmount);
  const done = remaining === 0;

  async function adjust(sign: 1 | -1) {
    const major = Number(amount.replace(",", "."));
    if (!Number.isFinite(major) || major <= 0) {
      onError("Enter an amount greater than zero");
      return;
    }
    const next = Math.min(goal.targetAmount, Math.max(0, goal.savedAmount + sign * toMinor(major, currency)));
    setBusy(true);
    onError(null);
    try {
      await api(`/api/goals/${goal.id}`, { method: "PATCH", body: { savedAmount: next } });
      setAmount("");
      notifyDataChanged({ title: "Savings updated", detail: goal.name });
    } catch (err) {
      onError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <li>
      <Card className="grid gap-4">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ backgroundColor: `${goal.color}33`, color: "var(--ink)" }}>
            <PiggyBank className="h-5 w-5" />
          </span>
          <div className="flex gap-1">
            <button type="button" aria-label={`Edit ${goal.name}`} onClick={onEdit} className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-ink">
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" aria-label={`Delete ${goal.name}`} onClick={onDelete} className="grid h-11 w-11 place-items-center rounded-xl text-muted hover:bg-surface-2 hover:text-spend">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div>
          <p className="font-semibold">{goal.name}</p>
          <p className="text-xs text-muted">
            {goal.targetDate ? `Target date ${goal.targetDate}` : "No target date"}
          </p>
        </div>
        <div className="grid gap-2">
          <div className="flex items-baseline justify-between">
            <span className="display-num text-2xl font-semibold">{formatMoney(goal.savedAmount, currency)}</span>
            <span className="text-sm text-muted">of {formatMoney(goal.targetAmount, currency)}</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`${goal.name} progress`}>
            <div className="h-full rounded-full transition-[width]" style={{ width: `${pct}%`, backgroundColor: goal.color }} />
          </div>
          <p className="text-xs text-muted">{done ? "Goal reached" : `${formatMoney(remaining, currency)} to go · ${pct}%`}</p>
        </div>
        {!done && (
          <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
            <Field label="Amount" htmlFor={`goal-amt-${goal.id}`}>
              <Input id={`goal-amt-${goal.id}`} type="number" step="any" min="0" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0" />
            </Field>
            <Button className="self-end" disabled={busy || !amount} onClick={() => adjust(1)}>Add</Button>
            <Button className="self-end" variant="secondary" disabled={busy || !amount} onClick={() => adjust(-1)}>Withdraw</Button>
          </div>
        )}
      </Card>
    </li>
  );
}
