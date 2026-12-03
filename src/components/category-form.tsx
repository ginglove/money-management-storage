"use client";

import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged } from "@/lib/data-events";
import type { CategoryRow } from "@/lib/types";
import { Alert, Button, Field, Input, Modal, Select } from "./ui";
import { ICON_CHOICES, getIcon } from "./icons";

const COLORS = ["#f97316", "#0ea5e9", "#ec4899", "#8b5cf6", "#f43f5e", "#10b981", "#6366f1", "#f59e0b", "#14b8a6", "#16a34a", "#64748b"];

/** "shopping-bag" -> "Shopping bag": the label screen readers and tooltips use for an icon key. */
function iconLabel(key: string) {
  const words = key.replace(/-/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function CategoryForm({
  open,
  onClose,
  editing,
  defaultKind = "expense",
}: {
  open: boolean;
  onClose: () => void;
  editing?: CategoryRow | null;
  defaultKind?: "income" | "expense";
}) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"income" | "expense">(defaultKind);
  const [color, setColor] = useState(COLORS[0]);
  const [icon, setIcon] = useState("tag");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setName(editing?.name ?? "");
    setKind(editing?.kind ?? defaultKind);
    setColor(editing?.color ?? COLORS[0]);
    setIcon(editing?.icon ?? "tag");
  }, [open, editing, defaultKind]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body = { name, kind, color, icon };
      if (editing) {
        // Kind is fixed once a category exists so existing transactions stay consistent.
        await api(`/api/categories/${editing.id}`, { method: "PATCH", body: { name, color, icon } });
      } else {
        await api("/api/categories", { method: "POST", body });
      }
      notifyDataChanged({ title: editing ? "Category updated" : "Category created", detail: name });
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  const Preview = getIcon(icon);
  return (
    <Modal open={open} onClose={onClose} title={editing ? "Edit category" : "New category"}>
      <form onSubmit={submit} className="grid gap-4" noValidate>
        <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
          <span className="grid h-11 w-11 place-items-center rounded-2xl" style={{ backgroundColor: `${color}2e`, color }}>
            <Preview className="h-5 w-5" />
          </span>
          <span className="font-semibold">{name || "Preview"}</span>
        </div>
        <Field label="Name" htmlFor="cat-name">
          <Input id="cat-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
        </Field>
        <Field label="Type" htmlFor="cat-kind" hint={editing ? "Type cannot be changed after creation" : undefined}>
          <Select id="cat-kind" value={kind} disabled={Boolean(editing)} onChange={(e) => setKind(e.target.value as "income" | "expense")}>
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </Select>
        </Field>
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Icon</legend>
          <div className="grid grid-cols-6 gap-1.5 sm:grid-cols-8">
            {ICON_CHOICES.map((key) => {
              const Glyph = getIcon(key);
              const label = iconLabel(key);
              const selected = icon === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  aria-pressed={selected}
                  title={label}
                  onClick={() => setIcon(key)}
                  className={`grid h-11 w-full place-items-center rounded-2xl transition ${
                    selected ? "bg-surface-2 ring-2 ring-brand" : "text-muted hover:bg-surface-2 hover:text-ink"
                  }`}
                  style={selected ? { color } : undefined}
                >
                  <Glyph className="h-5 w-5" />
                </button>
              );
            })}
          </div>
        </fieldset>
        <fieldset className="grid gap-2">
          <legend className="text-sm font-medium">Colour</legend>
          <div className="flex flex-wrap gap-1">
            {COLORS.map((c) => (
              <label key={c} className="grid h-11 w-11 cursor-pointer place-items-center rounded-full">
                <input type="radio" name="cat-color" value={c} checked={color === c} onChange={() => setColor(c)} className="peer sr-only" />
                <span className="block h-8 w-8 rounded-full peer-checked:ring-2 peer-checked:ring-ink peer-checked:ring-offset-2 peer-checked:ring-offset-surface peer-focus-visible:ring-2 peer-focus-visible:ring-brand" style={{ backgroundColor: c }} aria-label={c} />
              </label>
            ))}
          </div>
        </fieldset>
        {error && <Alert>{error}</Alert>}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !name.trim()}>
            {saving ? "Saving…" : editing ? "Save" : "Create category"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
