"use client";

import { useEffect, useState, useCallback } from "react";
import { api, type EventoEsternoDto } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media-url";

type Status = "DRAFT" | "PUBLISHED";

/** Stato del form (sottoinsieme editabile di EventoEsternoDto). */
type FormState = Partial<EventoEsternoDto>;

const EMPTY: FormState = {
  title: "",
  slug: "",
  data: "",
  oraInizio: "",
  location: "",
  address: "",
  organizzatori: "",
  promotori: "",
  relatori: "",
  linkUrl: "",
  contenuto: "",
  daNonPerdere: false,
  heroCarousel: false,
  status: "DRAFT",
};

function slugify(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

function mediaUrlById(id: string | null | undefined): string | null {
  if (!id) return null;
  return resolveMediaUrl({ id } as unknown as Parameters<typeof resolveMediaUrl>[0]);
}

export default function AdminEventiEsterniPage() {
  const [filter, setFilter] = useState<Status>("DRAFT");
  const [rows, setRows] = useState<EventoEsternoDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState<EventoEsternoDto | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    // Proxy AUTENTICATO (/api/cms/*): aggiunge il Bearer Keycloak, così il
    // backend riconosce l'admin e restituisce anche le bozze (lo status non
    // PUBLISHED è gated ai soli autenticati). Il rewrite /cms-api/* è anonimo
    // e tornerebbe solo i PUBLISHED.
    fetch(`/api/cms/eventi-esterni?page=0&size=100&status=${filter}`)
      .then((r) => { if (!r.ok) throw new Error(`Errore ${r.status}`); return r.json(); })
      .then((d) => setRows(d.items ?? []))
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, [filter]);

  useEffect(() => { load(); }, [load]);

  const openNew = () => { setEditing(null); setForm(EMPTY); setShowForm(true); };
  const openEdit = (e: EventoEsternoDto) => {
    setEditing(e);
    setForm({ ...e, data: e.data ?? "", oraInizio: e.oraInizio ?? "" });
    setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setEditing(null); setForm(EMPTY); };

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const handleUpload = async (file: File, field: "fotoMediaId" | "volantinoMediaId") => {
    try {
      const media = await api.media.upload(file);
      set(field, String(media.id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Upload fallito");
    }
  };

  const save = async () => {
    if (!form.title?.trim()) { alert("Il titolo è obbligatorio."); return; }
    if (!form.data) { alert("La data è obbligatoria."); return; }
    setBusy(true);
    try {
      const payload: FormState = {
        ...form,
        slug: form.slug?.trim() || slugify(form.title),
      };
      if (editing) {
        await api.eventiEsterni.update(editing.id, payload);
      } else {
        await api.eventiEsterni.create(payload);
      }
      closeForm();
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Salvataggio fallito");
    } finally {
      setBusy(false);
    }
  };

  const publish = async (e: EventoEsternoDto) => {
    if (!confirm(`Pubblicare "${e.title}"? Verrà inviata la notifica WhatsApp.`)) return;
    try { await api.eventiEsterni.publish(e.id); load(); }
    catch (err) { alert(err instanceof Error ? err.message : "Errore"); }
  };

  const remove = async (e: EventoEsternoDto) => {
    if (!confirm(`Eliminare "${e.title}"?`)) return;
    try { await api.eventiEsterni.remove(e.id); load(); }
    catch (err) { alert(err instanceof Error ? err.message : "Errore"); }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">Eventi segnalati</h2>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuovo evento segnalato
        </button>
      </div>

      <div className="flex gap-2 mb-4">
        {(["DRAFT", "PUBLISHED"] as Status[]).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`px-4 py-1.5 rounded-full text-sm font-semibold ${
              filter === s ? "bg-[#1a3a5c] text-white" : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {s === "DRAFT" ? "Bozze" : "Pubblicati"}
          </button>
        ))}
      </div>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {loading ? (
        <p className="text-neutral-400 text-sm py-8">Caricamento…</p>
      ) : rows.length === 0 ? (
        <p className="text-neutral-500 text-sm py-8">Nessun evento segnalato {filter === "DRAFT" ? "in bozza" : "pubblicato"}.</p>
      ) : (
        <div className="space-y-2">
          {rows.map((e) => {
            const poster = mediaUrlById(e.fotoMediaId ?? e.volantinoMediaId);
            return (
              <div key={e.id} className="flex items-center gap-3 bg-white rounded-lg border border-neutral-200 p-3">
                {poster && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={poster} alt="" className="w-10 h-14 object-cover rounded border border-neutral-100 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-neutral-800 truncate">{e.title}</p>
                  <p className="text-xs text-neutral-500">
                    {e.data}{e.oraInizio ? ` · ${e.oraInizio.slice(0, 5)}` : ""}{e.location ? ` — ${e.location}` : ""}
                    {e.heroCarousel ? " · 🎠 hero" : ""}{e.daNonPerdere ? " · ⭐ home" : ""}
                  </p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  {e.status !== "PUBLISHED" && (
                    <button onClick={() => publish(e)} className="text-xs font-semibold text-green-700 hover:text-green-800 px-2 py-1">Pubblica</button>
                  )}
                  <button onClick={() => openEdit(e)} className="text-xs font-semibold text-[#4a90c4] hover:text-[#1a3a5c] px-2 py-1">Modifica</button>
                  <button onClick={() => remove(e)} className="text-xs font-semibold text-red-500 hover:text-red-700 px-2 py-1">Elimina</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-start justify-center overflow-y-auto p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl my-8 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#1a3a5c]">{editing ? "Modifica" : "Nuovo"} evento segnalato</h3>
              <button onClick={closeForm} className="text-neutral-400 hover:text-neutral-600">✕</button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-neutral-600">Titolo *</span>
                <input value={form.title ?? ""} onChange={(e) => set("title", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-neutral-600">Slug (auto se vuoto)</span>
                <input value={form.slug ?? ""} onChange={(e) => set("slug", e.target.value)} placeholder={form.title ? slugify(form.title) : ""} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm font-mono" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-neutral-600">Data *</span>
                <input type="date" value={form.data ?? ""} onChange={(e) => set("data", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-neutral-600">Ora inizio</span>
                <input type="time" value={(form.oraInizio ?? "").slice(0, 5)} onChange={(e) => set("oraInizio", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-neutral-600">Luogo</span>
                <input value={form.location ?? ""} onChange={(e) => set("location", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-neutral-600">Indirizzo</span>
                <input value={form.address ?? ""} onChange={(e) => set("address", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-neutral-600">Organizzatore</span>
                <input value={form.organizzatori ?? ""} onChange={(e) => set("organizzatori", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs font-semibold text-neutral-600">Promotori</span>
                <input value={form.promotori ?? ""} onChange={(e) => set("promotori", e.target.value)} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-neutral-600">Relatori (testo libero)</span>
                <input value={form.relatori ?? ""} onChange={(e) => set("relatori", e.target.value)} placeholder="Es. Mons. Erio Castellucci, don Giacomo Violi" className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-neutral-600">Link esterno (fonte/iscrizione)</span>
                <input value={form.linkUrl ?? ""} onChange={(e) => set("linkUrl", e.target.value)} placeholder="https://…" className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm" />
              </label>
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-neutral-600">Descrizione / contenuto</span>
                <textarea value={form.contenuto ?? ""} onChange={(e) => set("contenuto", e.target.value)} rows={3} className="w-full mt-1 rounded border border-neutral-300 px-3 py-2 text-sm resize-y" />
              </label>

              {/* Locandina */}
              <div className="sm:col-span-2 flex items-center gap-4">
                {mediaUrlById(form.volantinoMediaId ?? form.fotoMediaId) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={mediaUrlById(form.volantinoMediaId ?? form.fotoMediaId)!} alt="" className="w-16 h-22 object-cover rounded border border-neutral-200" />
                )}
                <label className="text-sm">
                  <span className="text-xs font-semibold text-neutral-600 block mb-1">Locandina (volantino)</span>
                  <input type="file" accept="image/*,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) handleUpload(f, "volantinoMediaId"); }} className="text-xs" />
                </label>
              </div>

              <div className="sm:col-span-2 flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!form.daNonPerdere} onChange={(e) => set("daNonPerdere", e.target.checked)} />
                  In evidenza in homepage (sezione Eventi segnalati)
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={!!form.heroCarousel} onChange={(e) => set("heroCarousel", e.target.checked)} />
                  Proponibile nel hero carousel
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <button onClick={closeForm} className="px-4 py-2 rounded-lg text-sm text-neutral-600 hover:bg-neutral-100">Annulla</button>
              <button onClick={save} disabled={busy} className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#1a3a5c] text-white hover:bg-[#2a5a8c] disabled:opacity-50">
                {busy ? "Salvataggio…" : editing ? "Salva modifiche" : "Crea bozza"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
