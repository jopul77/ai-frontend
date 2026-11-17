"use client";

import { useEffect, useState } from "react";
import { api, type RelatoreDto, type RelatoreInput } from "@/lib/api";
import { ResponsiveTable, type ColumnDef } from "@/components/admin/ResponsiveTable";

export default function AdminRelatoriPage() {
  const [relatori, setRelatori] = useState<RelatoreDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New relatore form
  const [showNew, setShowNew] = useState(false);
  const [newForm, setNewForm] = useState<RelatoreInput>({ nome: "", slug: "", bio: "" });
  const [saving, setSaving] = useState(false);

  // Edit inline — V31/V32: include topics + hubEnabled
  const [editId, setEditId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<RelatoreInput>({
    nome: "",
    slug: "",
    bio: "",
    topics: [],
    hubEnabled: true,
  });
  // Buffer testo per textarea topics (un topic per riga). Parsing avviene
  // su submit (split \n, trim, filter blank).
  const [editTopicsText, setEditTopicsText] = useState("");


  const load = () => {
    setLoading(true);
    setError(null);
    // V32: adminList ritorna anche i relatori con hub_enabled=false
    // (cosi' l'editor puo' riattivarli). La list pubblica li filtra.
    api.relatori
      .adminList()
      .then(setRelatori)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.nome.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api.relatori.create(newForm);
      setNewForm({ nome: "", slug: "", bio: "" });
      setShowNew(false);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nella creazione");
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (r: RelatoreDto) => {
    setEditId(r.id);
    setEditForm({
      nome: r.nome,
      slug: r.slug,
      bio: r.bio ?? "",
      topics: r.topics ?? [],
      hubEnabled: r.hubEnabled ?? true,
    });
    // Topics editor: textarea con un topic per riga (UX semplice, no library
    // tag-input). Si parsa al submit.
    setEditTopicsText((r.topics ?? []).join("\n"));
  };

  const handleUpdate = async (slug: string) => {
    setSaving(true);
    setError(null);
    try {
      // Parse topics: split \n, trim, lowercase (coerente con backend
      // sanitization), filter blank, dedup.
      const parsedTopics = Array.from(new Set(
        editTopicsText
          .split("\n")
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 80),
      ));
      await api.relatori.update(slug, {
        ...editForm,
        topics: parsedTopics,
      });
      setEditId(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nell'aggiornamento");
    } finally {
      setSaving(false);
    }
  };

  /** Quick toggle hub_enabled senza entrare in edit mode (1 click). */
  const toggleHub = async (r: RelatoreDto) => {
    const newValue = !r.hubEnabled;
    if (!newValue && !confirm(
      `Disabilitare la pagina pubblica di "${r.nome}"?\n\n` +
      `La pagina /eventi/relatore/${r.slug} ritornera' 404 e sparira' dal sitemap. ` +
      `Riattivabile in qualsiasi momento.`
    )) return;
    try {
      // Update parziale: preserva nome/bio/topics, cambia solo hubEnabled
      await api.relatori.update(r.slug, {
        nome: r.nome,
        slug: r.slug,
        bio: r.bio ?? "",
        hubEnabled: newValue,
      });
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nel toggle");
    }
  };

  const handleDelete = async (slug: string, nome: string) => {
    if (!confirm(`Eliminare "${nome}"?`)) return;
    try {
      await api.relatori.delete(slug);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore nell'eliminazione");
    }
  };

  const columns: ColumnDef<RelatoreDto>[] = [
    {
      key: "nome",
      header: "Nome",
      hideMobileLabel: true,
      cellClassName: "font-medium text-neutral-800",
      render: (r) =>
        editId === r.id ? (
          <input
            type="text"
            value={editForm.nome}
            onChange={(e) => setEditForm((p) => ({ ...p, nome: e.target.value }))}
            className="w-full rounded border border-neutral-300 px-2 py-1 text-sm"
          />
        ) : (
          <div className="flex items-center gap-2">
            {r.avatar && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={r.avatar.url?.startsWith("http") ? r.avatar.url : `/cms-api/media/${r.avatar.id}`}
                alt={r.nome}
                className="w-7 h-7 rounded-full object-cover"
              />
            )}
            {r.nome}
          </div>
        ),
    },
    {
      key: "slug",
      header: "Slug",
      mobileLabel: "Slug",
      priority: "sm",
      cellClassName: "text-neutral-500",
      render: (r) =>
        editId === r.id ? (
          <input
            type="text"
            value={editForm.slug ?? ""}
            onChange={(e) => setEditForm((p) => ({ ...p, slug: e.target.value }))}
            className="w-full rounded border border-neutral-300 px-2 py-1 text-sm"
          />
        ) : (
          r.slug
        ),
    },
    {
      key: "bio",
      header: "Bio",
      mobileLabel: "Bio",
      priority: "md",
      cellClassName: "text-neutral-500 truncate max-w-[200px]",
      render: (r) =>
        editId === r.id ? (
          <input
            type="text"
            value={editForm.bio ?? ""}
            onChange={(e) => setEditForm((p) => ({ ...p, bio: e.target.value }))}
            className="w-full rounded border border-neutral-300 px-2 py-1 text-sm"
          />
        ) : (
          r.bio || "—"
        ),
    },
    {
      key: "topics",
      header: "Argomenti (override)",
      mobileLabel: "Argomenti",
      priority: "lg",
      cellClassName: "text-xs",
      render: (r) =>
        editId === r.id ? (
          <div>
            <textarea
              value={editTopicsText}
              onChange={(e) => setEditTopicsText(e.target.value)}
              rows={4}
              placeholder="un argomento per riga&#10;es:&#10;educazione dei giovani&#10;fede e cultura"
              className="w-full rounded border border-neutral-300 px-2 py-1 text-xs font-mono leading-relaxed"
            />
            <p className="text-[10px] text-neutral-500 mt-1 leading-tight">
              Vuoto = AI auto-genera dai titoli eventi. Compilato = override editoriale, AI saltata.
            </p>
          </div>
        ) : r.topics && r.topics.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {r.topics.slice(0, 4).map((t) => (
              <span key={t} className="px-1.5 py-0.5 rounded bg-[#1a3a5c]/10 text-[#1a3a5c] text-[10px] font-medium">
                {t}
              </span>
            ))}
            {r.topics.length > 4 && (
              <span className="text-neutral-400 text-[10px]">+{r.topics.length - 4}</span>
            )}
          </div>
        ) : (
          <span className="text-neutral-400 italic">auto (AI)</span>
        ),
    },
    {
      key: "hub",
      header: "Pubblica",
      mobileLabel: "Pubblica",
      priority: "sm",
      render: (r) =>
        editId === r.id ? (
          <label className="inline-flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={editForm.hubEnabled ?? true}
              onChange={(e) => setEditForm((p) => ({ ...p, hubEnabled: e.target.checked }))}
              className="rounded border-neutral-300"
            />
            <span>Pagina pubblica</span>
          </label>
        ) : (
          <button
            type="button"
            onClick={() => toggleHub(r)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider transition-colors ${
              r.hubEnabled
                ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                : "bg-neutral-200 text-neutral-600 hover:bg-neutral-300"
            }`}
            title={r.hubEnabled
              ? "Pagina pubblica ATTIVA — click per spegnere"
              : "Pagina pubblica SPENTA (404) — click per riattivare"}
          >
            {r.hubEnabled ? "ON" : "OFF"}
          </button>
        ),
    },
  ];

  const renderActions = (r: RelatoreDto) =>
    editId === r.id ? (
      <>
        <button
          onClick={() => handleUpdate(r.slug)}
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
        <button onClick={() => startEdit(r)} className="text-[#4a90c4] hover:text-[#1a3a5c] font-medium text-xs uppercase">
          Modifica
        </button>
        <button onClick={() => handleDelete(r.slug, r.nome)} className="text-red-500 hover:text-red-700 font-medium text-xs uppercase">
          Elimina
        </button>
      </>
    );

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">Relatori</h2>
        <button onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-3 sm:px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium whitespace-nowrap">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden sm:inline">Nuovo relatore</span>
          <span className="sm:hidden">Nuovo</span>
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      {/* New relatore form */}
      {showNew && (
        <form onSubmit={handleCreate} className="mb-6 bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
          {/* 1 col fino a tablet, 3 col da md+ (cfr. AUDIT_MOBILE_ADMIN.md #6). */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input type="text" required value={newForm.nome} onChange={(e) => setNewForm(p => ({ ...p, nome: e.target.value }))}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Nome *" />
            <input type="text" value={newForm.slug ?? ""} onChange={(e) => setNewForm(p => ({ ...p, slug: e.target.value }))}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Slug (auto)" />
            <input type="text" value={newForm.bio ?? ""} onChange={(e) => setNewForm(p => ({ ...p, bio: e.target.value }))}
              className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Breve bio" />
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={saving}
              className="bg-[#1a3a5c] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#2a5a8c] disabled:opacity-50">
              {saving ? "Creazione…" : "Crea relatore"}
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
        rows={relatori}
        keyFn={(r) => r.id}
        loading={loading}
        emptyText="Nessun relatore"
        actionsWidthClass="w-40"
        actions={renderActions}
      />
    </div>
  );
}
