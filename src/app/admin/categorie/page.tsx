"use client";

import { useEffect, useState } from "react";
import { api, type CategoryDto, type CategoryInput } from "@/lib/api";
import { ResponsiveTable, type ColumnDef } from "@/components/admin/ResponsiveTable";

export default function AdminCategoriePage() {
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New category form
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState<CategoryInput>({ name: "", slug: "", description: "", displayOrder: 0 });
  const [saving, setSaving] = useState(false);

  // Edit inline
  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<CategoryInput>({ name: "", slug: "", description: "", displayOrder: 0 });

  const load = () => {
    setLoading(true);
    setError(null);
    fetch("/cms-api/categories")
      .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
      .then(setCategories)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api.categories.create(newForm);
      setNewForm({ name: "", slug: "", description: "", displayOrder: 0 });
      setShowNew(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nella creazione");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (c: CategoryDto) => {
    setEditId(c.id);
    setEditForm({ name: c.name, slug: c.slug, description: c.description ?? "" });
  };

  const handleUpdate = async (id: number) => {
    setSaving(true);
    setError(null);
    try {
      await api.categories.update(id, editForm);
      setEditId(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nell'aggiornamento");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Eliminare la categoria "${name}"?`)) return;
    try {
      await api.categories.delete(id);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore nell'eliminazione");
    }
  };

  // Le colonne renderizzano la cella in modalita' view oppure input se la
  // riga e' in edit. ResponsiveTable usa le stesse render() sia per la
  // tabella desktop che per la card mobile.
  const columns: ColumnDef<CategoryDto>[] = [
    {
      key: "name",
      header: "Nome",
      hideMobileLabel: true,
      cellClassName: "font-medium text-neutral-800",
      render: (c) =>
        editId === c.id ? (
          <input
            type="text"
            value={editForm.name}
            onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
            className="w-full rounded border border-neutral-300 px-2 py-1 text-sm"
          />
        ) : (
          c.name
        ),
    },
    {
      key: "slug",
      header: "Slug",
      mobileLabel: "Slug",
      priority: "sm",
      cellClassName: "text-neutral-500",
      render: (c) =>
        editId === c.id ? (
          <input
            type="text"
            value={editForm.slug ?? ""}
            onChange={(e) => setEditForm((p) => ({ ...p, slug: e.target.value }))}
            className="w-full rounded border border-neutral-300 px-2 py-1 text-sm"
          />
        ) : (
          c.slug
        ),
    },
    {
      key: "description",
      header: "Descrizione",
      mobileLabel: "Descr.",
      priority: "md",
      cellClassName: "text-neutral-500",
      render: (c) =>
        editId === c.id ? (
          <input
            type="text"
            value={editForm.description ?? ""}
            onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
            className="w-full rounded border border-neutral-300 px-2 py-1 text-sm"
          />
        ) : (
          c.description || "—"
        ),
    },
  ];

  const renderActions = (c: CategoryDto) =>
    editId === c.id ? (
      <>
        <button
          onClick={() => handleUpdate(c.id)}
          disabled={saving}
          className="text-green-600 hover:text-green-800 font-medium text-xs uppercase disabled:opacity-50"
        >
          Salva
        </button>
        <button
          onClick={() => setEditId(null)}
          className="text-neutral-500 hover:text-neutral-700 font-medium text-xs uppercase"
        >
          Annulla
        </button>
      </>
    ) : (
      <>
        <button onClick={() => startEdit(c)} className="text-[#4a90c4] hover:text-[#1a3a5c] font-medium text-xs uppercase">
          Modifica
        </button>
        <button onClick={() => handleDelete(c.id, c.name)} className="text-red-500 hover:text-red-700 font-medium text-xs uppercase">
          Elimina
        </button>
      </>
    );

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">Categorie</h2>
        <button onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium whitespace-nowrap">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden sm:inline">Nuova categoria</span>
          <span className="sm:hidden">Nuova</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      {/* New category form */}
      {showNew && (
        <form onSubmit={handleCreate} className="mb-6 bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
          {/* Form inline su 1 colonna fino a tablet (768px), poi 3 colonne.
              Su sm (640px) le 3 colonne diventavano troppo strette per i nomi
              categoria. Cfr. AUDIT_MOBILE_ADMIN.md fix #6. */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="text" required value={newForm.name} onChange={(e) => setNewForm(p => ({ ...p, name: e.target.value }))}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Nome *" />
            <input type="text" value={newForm.slug ?? ""} onChange={(e) => setNewForm(p => ({ ...p, slug: e.target.value }))}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Slug (auto)" />
            <input type="text" value={newForm.description ?? ""} onChange={(e) => setNewForm(p => ({ ...p, description: e.target.value }))}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Descrizione" />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving}
              className="bg-[#1a3a5c] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#2a5a8c] disabled:opacity-50">
              {saving ? "Creazione…" : "Crea categoria"}
            </button>
            <button type="button" onClick={() => setShowNew(false)}
              className="px-4 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-600 hover:bg-neutral-50">
              Annulla
            </button>
          </div>
        </form>
      )}

      <ResponsiveTable
        columns={columns}
        rows={categories}
        keyFn={(c) => c.id}
        loading={loading}
        emptyText="Nessuna categoria"
        actionsWidthClass="w-40"
        actions={renderActions}
      />
    </div>
  );
}
