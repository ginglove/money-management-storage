"use client";

import { useCallback, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Alert, Button, Card, PageHeader, Spinner } from "@/components/ui";
import { CategoryIcon } from "@/components/icons";
import { CategoryForm } from "@/components/category-form";
import { api, errorMessage } from "@/lib/client-api";
import { notifyDataChanged, useLoader } from "@/lib/data-events";
import type { CategoryRow } from "@/lib/types";

export default function CategoriesPage() {
  const load = useCallback(() => api<{ categories: CategoryRow[] }>("/api/categories"), []);
  const { data, error, loading } = useLoader(load);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [defaultKind, setDefaultKind] = useState<"income" | "expense">("expense");
  const [actionError, setActionError] = useState<string | null>(null);

  function openNew(kind: "income" | "expense") {
    setEditing(null);
    setDefaultKind(kind);
    setFormOpen(true);
  }

  async function remove(c: CategoryRow) {
    if (!window.confirm(`Delete "${c.name}"? Existing transactions keep their amounts but lose this category.`)) return;
    setActionError(null);
    try {
      await api(`/api/categories/${c.id}`, { method: "DELETE" });
      notifyDataChanged({ title: "Category deleted", detail: c.name });
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (loading && !data) return <Spinner label="Loading categories" />;
  if (error) return <Alert>{error}</Alert>;

  const expense = (data?.categories ?? []).filter((c) => c.kind === "expense");
  const income = (data?.categories ?? []).filter((c) => c.kind === "income");

  return (
    <div className="grid gap-6">
      <PageHeader title="Categories" subtitle="Group your income and spending the way you think about it." />
      {actionError && <Alert>{actionError}</Alert>}
      <div className="grid gap-6 lg:grid-cols-2">
        <CategoryList title="Spending" items={expense} onAdd={() => openNew("expense")} onEdit={(c) => { setEditing(c); setFormOpen(true); }} onDelete={remove} />
        <CategoryList title="Income" items={income} onAdd={() => openNew("income")} onEdit={(c) => { setEditing(c); setFormOpen(true); }} onDelete={remove} />
      </div>
      <CategoryForm open={formOpen} onClose={() => setFormOpen(false)} editing={editing} defaultKind={defaultKind} />
    </div>
  );
}

function CategoryList({
  title,
  items,
  onAdd,
  onEdit,
  onDelete,
}: {
  title: string;
  items: CategoryRow[];
  onAdd: () => void;
  onEdit: (c: CategoryRow) => void;
  onDelete: (c: CategoryRow) => void;
}) {
  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="display-num text-xl font-semibold">{title}</h2>
        <Button variant="secondary" onClick={onAdd} className="px-4">
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>
      <ul className="divide-y divide-line">
        {items.map((c) => (
          <li key={c.id} className="flex items-center gap-2 py-1.5 sm:gap-3">
            <CategoryIcon name={c.icon} color={c.color} />
            <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
            <button type="button" aria-label={`Edit ${c.name}`} onClick={() => onEdit(c)} className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-muted transition hover:bg-surface-2 hover:text-ink active:bg-surface-2">
              <Pencil className="h-4 w-4" />
            </button>
            <button type="button" aria-label={`Delete ${c.name}`} onClick={() => onDelete(c)} className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-muted transition hover:bg-surface-2 hover:text-spend active:bg-surface-2">
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
        {items.length === 0 && <li className="py-6 text-center text-sm text-muted">No categories yet.</li>}
      </ul>
    </Card>
  );
}
