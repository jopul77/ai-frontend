"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { TipTapEditor } from "@/components/admin/TipTapEditor";
import { EventoMediaManager } from "@/components/admin/EventoMediaManager";
import { PageBuilderEditor } from "@/components/admin/builder/PageBuilderEditor";
import {
  deserializeBlocks,
  isBlockContent,
} from "@/components/admin/builder/types";
import { PageRenderer } from "@/components/PageRenderer";
import { api, type EventoInput, type RelatoreDto, type EventoDto } from "@/lib/api";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import { LUOGO_CONSIGLIO, TIPI_BASE, tipiUsati, tipoAttivita } from "@/lib/tipo-attivita";
import { makeImagesResponsive } from "@/lib/sanitize-html";
import { SocialPublishButtons } from "@/components/admin/SocialPublishButtons";

interface EventoForm {
  titolo: string;
  slug: string;
  data: string;
  luogo: string;
  contenuto: string;
  descrizione: string;
  organizzatori: string;
  videoUrl: string;
  linkUrl: string;
  daNonPerdere: boolean;
  relatoreIds: number[];
  volantinoMediaId: string;
  fotoMediaId: string;
  sidebarMode: "compact" | "full" | "hidden";
  sidebarScrollMs: number;
  mediaPosition: "above" | "below" | "hidden";
  // E3 — campi temporali e indirizzo dall'AI extraction (modificabili manualmente)
  oraInizio: string;   // "HH:mm" o ""
  oraFine: string;     // "HH:mm" o ""
  dataFine: string;    // YYYY-MM-DD o ""
  indirizzo: string;   // libero
}

const EMPTY: EventoForm = {
  titolo: "",
  slug: "",
  data: new Date().toISOString().slice(0, 10),
  luogo: "",
  contenuto: "",
  descrizione: "",
  organizzatori: "",
  videoUrl: "",
  linkUrl: "",
  daNonPerdere: false,
  relatoreIds: [],
  volantinoMediaId: "",
  fotoMediaId: "",
  sidebarMode: "compact",
  sidebarScrollMs: 240000,
  mediaPosition: "above",
  oraInizio: "",
  oraFine: "",
  dataFine: "",
  indirizzo: "",
};

/**
 * Somma `hours` ore a un orario "HH:mm" e restituisce il risultato sempre
 * in formato "HH:mm" (24h). Wrap-around oltre la mezzanotte: 23:00 + 2h → 01:00.
 */
function addHours(hhmm: string, hours: number): string {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const total = (h * 60 + m + hours * 60 + 24 * 60) % (24 * 60);
  const hh = Math.floor(total / 60).toString().padStart(2, "0");
  const mm = (total % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

export function EventoEditor({ slug }: { slug?: string }) {
  // Relatori, opzioni della pagina di dettaglio e "da non perdere" sono del sito storico.
  const { storico } = useSitoAdmin();
  // Tipi di attività (sito del consigliere): quelli di base più quelli già usati.
  const [tipi, setTipi] = useState<string[]>([...TIPI_BASE]);
  const [nuovoTipo, setNuovoTipo] = useState("");
  useEffect(() => {
    if (storico) return;
    fetch("/cms-api/eventi?page=0&size=1000")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: EventoDto[] }) => setTipi((prima) => {
        const tutti = tipiUsati(d.items ?? []);
        for (const t of prima) if (!tutti.some((x) => x.toLowerCase() === t.toLowerCase())) tutti.push(t);
        return tutti;
      }))
      .catch(() => undefined);
  }, [storico]);

  const router = useRouter();
  const [form, setForm] = useState<EventoForm>(EMPTY);
  const [relatori, setRelatori] = useState<RelatoreDto[]>([]);
  const [relatoriLoading, setRelatoriLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(!!slug);
  const [error, setError] = useState<string | null>(null);

  /**
   * Snapshot completo dell'evento appena caricato — usato dai bottoni
   * "Pubblica su Facebook/Instagram" che hanno bisogno di status, slug e
   * dei campi facebookPostId / instagramMediaId, non presenti in EventoForm.
   */
  const [eventoMeta, setEventoMeta] = useState<EventoDto | null>(null);

  // Media upload state
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [volantinoPreview, setVolantinoPreview] = useState<string | null>(null);
  const [uploadingFoto, setUploadingFoto] = useState(false);
  const [uploadingVolantino, setUploadingVolantino] = useState(false);
  const fotoInputRef = useRef<HTMLInputElement>(null);
  const volantinoInputRef = useRef<HTMLInputElement>(null);

  // ── Relatore autocomplete state ──
  const [relatoreQuery, setRelatoreQuery] = useState("");
  const [relatoreOpen, setRelatoreOpen] = useState(false);
  const [creatingRelatore, setCreatingRelatore] = useState(false);
  const relatoreRef = useRef<HTMLDivElement>(null);
  const [contentTab, setContentTab] = useState<"edit" | "preview">("edit");
  const [editorMode, setEditorMode] = useState<"html" | "blocks">("html");
  /** Chiave per forzare il remount del PageBuilderEditor quando passiamo
   *  contenuto diverso (es. switch di modalità, reset, load iniziale). */
  const [builderKey, setBuilderKey] = useState(0);

  // Click-outside chiude dropdown
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (relatoreRef.current && !relatoreRef.current.contains(e.target as Node)) {
        setRelatoreOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Suggerimenti filtrati (escludi già selezionati, filtra per query)
  const filteredRelatori = relatori.filter(
    (r) =>
      !form.relatoreIds.includes(r.id) &&
      r.nome.toLowerCase().includes(relatoreQuery.toLowerCase()),
  );
  const exactMatch = relatori.some(
    (r) => r.nome.toLowerCase() === relatoreQuery.trim().toLowerCase(),
  );

  const selectRelatore = useCallback((id: number) => {
    setForm((prev) => ({ ...prev, relatoreIds: [...prev.relatoreIds, id] }));
    setRelatoreQuery("");
    setRelatoreOpen(false);
  }, []);

  const removeRelatore = useCallback((id: number) => {
    setForm((prev) => ({
      ...prev,
      relatoreIds: prev.relatoreIds.filter((r) => r !== id),
    }));
  }, []);

  const createRelatore = async () => {
    const nome = relatoreQuery.trim();
    if (!nome || creatingRelatore) return;
    setCreatingRelatore(true);
    try {
      const created = await api.relatori.create({ nome });
      setRelatori((prev) => [...prev, created]);
      setForm((prev) => ({ ...prev, relatoreIds: [...prev.relatoreIds, created.id] }));
      setRelatoreQuery("");
      setRelatoreOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nella creazione del relatore");
    } finally {
      setCreatingRelatore(false);
    }
  };

  // ── Data loading ──
  useEffect(() => {
    fetch("/cms-api/relatori")
      .then((r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        return r.json();
      })
      .then((list: RelatoreDto[]) => setRelatori(list))
      .catch((err) => console.error("[EventoEditor] relatori non caricati:", err))
      .finally(() => setRelatoriLoading(false));
  }, []);

  useEffect(() => {
    if (!slug) return;
    fetch(`/cms-api/eventi/${slug}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Errore ${r.status} ${r.statusText}`);
        return r.json();
      })
      .then((ev) => {
        setEventoMeta(ev as EventoDto);
        setForm({
          titolo: ev.titolo ?? "",
          slug: ev.slug ?? "",
          data: ev.data ? ev.data.slice(0, 10) : "",
          luogo: ev.luogo ?? "",
          contenuto: ev.contenuto ?? "",
          descrizione: ev.descrizione ?? "",
          organizzatori: ev.organizzatori ?? "",
          videoUrl: ev.videoUrl ?? "",
          linkUrl: ev.linkUrl ?? "",
          daNonPerdere: ev.daNonPerdere ?? false,
          relatoreIds: (ev.relatori ?? []).map((r: RelatoreDto) => r.id),
          volantinoMediaId: ev.volantino?.id ? String(ev.volantino.id) : "",
          fotoMediaId: ev.foto?.id ? String(ev.foto.id) : "",
          sidebarMode: (ev.sidebarMode as "compact" | "full" | "hidden") ?? "compact",
          sidebarScrollMs: typeof ev.sidebarScrollMs === "number" ? ev.sidebarScrollMs : 240000,
          mediaPosition: (ev.mediaPosition as "above" | "below" | "hidden") ?? "above",
          oraInizio: typeof ev.oraInizio === "string" ? ev.oraInizio.slice(0, 5) : "",
          oraFine: typeof ev.oraFine === "string" ? ev.oraFine.slice(0, 5) : "",
          dataFine: typeof ev.dataFine === "string" ? ev.dataFine.slice(0, 10) : "",
          indirizzo: ev.indirizzo ?? "",
        });
        // Rileva modalità editor dal contenuto salvato
        if (ev.contenuto && isBlockContent(ev.contenuto)) {
          setEditorMode("blocks");
        }
        if (ev.foto?.id) {
          const url = ev.foto.url?.startsWith("http") ? ev.foto.url : `/cms-api/media/${ev.foto.id}`;
          if (ev.foto.mimeType?.startsWith("image/")) setFotoPreview(url);
        }
        if (ev.volantino?.id) {
          const url = ev.volantino.url?.startsWith("http") ? ev.volantino.url : `/cms-api/media/${ev.volantino.id}`;
          if (ev.volantino.mimeType?.startsWith("image/")) setVolantinoPreview(url);
          else setVolantinoPreview(null); // PDF, non mostrare preview
        }
      })
      .catch(() => setError("Errore nel caricamento dell'evento"))
      .finally(() => setLoading(false));
  }, [slug]);

  const update = useCallback(
    <K extends keyof EventoForm>(key: K, value: EventoForm[K]) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    [],
  );

  /** Sceglie il tipo: i due di base si leggono dal luogo, gli altri sono scritti a parte. */
  const scegliTipo = (t: string) =>
    setForm((prev) => {
      const inAula = prev.luogo.toLowerCase().includes("consiglio");
      if (t === "In Consiglio") return { ...prev, organizzatori: "", luogo: inAula ? prev.luogo : LUOGO_CONSIGLIO };
      if (t === "Sul territorio") return { ...prev, organizzatori: "", luogo: inAula ? "" : prev.luogo };
      return { ...prev, organizzatori: t };
    });

  const aggiungiTipo = () => {
    const t = nuovoTipo.trim().replace(/\s+/g, " ");
    if (!t) return;
    const esistente = tipi.find((x) => x.toLowerCase() === t.toLowerCase());
    if (!esistente) setTipi((prima) => [...prima, t]);
    scegliTipo(esistente ?? t);
    setNuovoTipo("");
  };

  // Il tipo dell'attività aperta compare sempre fra i pulsanti, anche se nessun'altra lo usa.
  useEffect(() => {
    const t = form.organizzatori.trim();
    if (t && !storico) setTipi((prima) => (prima.some((x) => x.toLowerCase() === t.toLowerCase()) ? prima : [...prima, t]));
  }, [form.organizzatori, storico]);

  /** Cambia la modalità editor (html ↔ blocks) convertendo il contenuto. */
  const switchEditorMode = useCallback(
    (next: "html" | "blocks") => {
      if (next === editorMode) return;
      const current = form.contenuto;

      if (next === "html") {
        // Blocks → HTML: estraiamo testo/html dai blocchi compatibili
        if (isBlockContent(current)) {
          const extracted = deserializeBlocks(current)
            .map((b) => {
              if (b.type === "html") return (b.props as { code: string }).code;
              if (b.type === "text") return (b.props as { html: string }).html;
              return "";
            })
            .filter((h) => h.trim().length > 0)
            .join("\n\n");
          const hasOtherBlocks = deserializeBlocks(current).some(
            (b) => b.type !== "html" && b.type !== "text",
          );
          if (
            hasOtherBlocks &&
            !confirm(
              "Alcuni blocchi (gallery, citazioni, ecc.) non possono essere convertiti in HTML e verranno rimossi. Continuare?",
            )
          ) {
            return;
          }
          setForm((prev) => ({ ...prev, contenuto: extracted }));
        }
      }
      // HTML → Blocks: il PageBuilderEditor al mount wrappa l'HTML in un blocco "html"
      // e chiamerà onChange restituendo il contenuto serializzato. Niente da fare qui.

      setEditorMode(next);
      setBuilderKey((k) => k + 1);
    },
    [editorMode, form.contenuto],
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      // ── Default temporali ──
      // Se l'editor non ha popolato dataFine/oraInizio/oraFine (tipico
      // quando l'evento è stato creato manualmente senza AI extraction),
      // applichiamo questi default sensati prima di salvare:
      //   • dataFine  → uguale a data (single-day);
      //   • oraInizio → 21:00 (orario standard degli incontri serali);
      //   • oraFine   → oraInizio + 2h (durata media degli incontri).
      const oraInizioFinal = form.oraInizio || "21:00";
      const oraFineFinal = form.oraFine || addHours(oraInizioFinal, 2);
      const dataFineFinal = form.dataFine || form.data;

      const payload: EventoInput = {
        titolo: form.titolo,
        slug: form.slug || undefined,
        data: form.data,
        luogo: form.luogo || undefined,
        contenuto: form.contenuto || undefined,
        descrizione: form.descrizione || undefined,
        organizzatori: form.organizzatori || undefined,
        videoUrl: form.videoUrl || undefined,
        linkUrl: form.linkUrl || undefined,
        daNonPerdere: form.daNonPerdere,
        relatoreIds: form.relatoreIds.length > 0 ? form.relatoreIds : undefined,
        volantinoMediaId: form.volantinoMediaId ? Number(form.volantinoMediaId) : undefined,
        fotoMediaId: form.fotoMediaId ? Number(form.fotoMediaId) : undefined,
        sidebarMode: form.sidebarMode,
        sidebarScrollMs: form.sidebarScrollMs,
        mediaPosition: form.mediaPosition,
        oraInizio: oraInizioFinal,
        oraFine: oraFineFinal,
        dataFine: dataFineFinal,
        indirizzo: form.indirizzo || null,
      };
      // Riallineiamo anche lo state locale così, dopo il salvataggio,
      // l'editor mostra i default appena applicati senza richiedere reload.
      setForm((prev) => ({
        ...prev,
        oraInizio: oraInizioFinal,
        oraFine: oraFineFinal,
        dataFine: dataFineFinal,
      }));
      if (slug) {
        await api.eventi.update(slug, payload);
        router.push("/admin/eventi");
      } else {
        const created = await api.eventi.create(payload);
        // Dopo la creazione, porta subito l'utente nella pagina di edit
        // così può aggiungere allegati media (richiedono lo slug).
        if (created?.slug) {
          router.push(`/admin/eventi/${created.slug}/edit`);
        } else {
          router.push("/admin/eventi");
        }
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nel salvataggio");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!slug) return;
    if (!confirm("Sei sicuro di voler eliminare questo evento?")) return;
    setDeleting(true);
    setError(null);
    try {
      await api.eventi.delete(slug);
      router.push("/admin/eventi");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nell'eliminazione");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return <div className="text-center py-12 text-neutral-400">Caricamento…</div>;
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm whitespace-pre-wrap">
          {error}
        </div>
      )}

      {/* Social publishing — visibile solo in editing di un evento esistente.
          Bottoni auto-disabilitati se status !== PUBLISHED. */}
      {eventoMeta && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-neutral-500 font-medium">
            Condividi sui social
            {eventoMeta.status && eventoMeta.status !== "PUBLISHED" && (
              <span className="ml-2 text-amber-600">
                (pubblica prima l&apos;evento sul sito)
              </span>
            )}
          </span>
          <SocialPublishButtons
            entityType="eventi"
            idOrSlug={eventoMeta.slug}
            status={eventoMeta.status}
            facebookPostId={eventoMeta.facebookPostId}
            facebookPublishedAt={eventoMeta.facebookPublishedAt}
            instagramMediaId={eventoMeta.instagramMediaId}
            instagramPublishedAt={eventoMeta.instagramPublishedAt}
            onPublished={() => {
              if (eventoMeta?.slug) {
                fetch(`/cms-api/eventi/${eventoMeta.slug}`)
                  .then((r) => (r.ok ? r.json() : null))
                  .then((fresh) => fresh && setEventoMeta(fresh as EventoDto))
                  .catch(() => {});
              }
            }}
          />
        </div>
      )}

      {/* Titolo */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Titolo *</label>
        <input
          type="text"
          required
          value={form.titolo}
          onChange={(e) => update("titolo", e.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          placeholder={storico ? "Titolo dell'evento" : "Es: Sopralluogo al parco di via Gramsci"}
        />
      </div>

      {/* Slug + Data */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Slug</label>
          <input
            type="text"
            value={form.slug}
            onChange={(e) => update("slug", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder="Generato automaticamente se vuoto"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Data *</label>
          <input
            type="date"
            required
            value={form.data}
            onChange={(e) => update("data", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
        </div>
      </div>

      {/* E3 — Data fine, ora inizio, ora fine: tutti opzionali, popolati dall'AI extraction */}
      <div className="grid sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Data fine</label>
          <input
            type="date"
            value={form.dataFine}
            onChange={(e) => update("dataFine", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
          <p className="text-xs text-neutral-400 mt-1">{storico ? "Solo per eventi multi-giorno" : "Solo se dura più giorni"}</p>
        </div>
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Ora inizio</label>
          <input
            type="time"
            value={form.oraInizio}
            onChange={(e) => update("oraInizio", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Ora fine</label>
          <input
            type="time"
            value={form.oraFine}
            onChange={(e) => update("oraFine", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
        </div>
      </div>

      {/* Tipo di attività: sul sito è l'etichetta accanto al titolo */}
      {!storico && (
        <div>
          <span className="block text-sm font-semibold text-neutral-700 mb-1">Tipo di attività</span>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tipo di attività">
            {tipi.map((t) => {
              const attivo = tipoAttivita(form) === t;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={attivo}
                  onClick={() => scegliTipo(t)}
                  className={`rounded-full border px-4 py-2 text-sm font-medium ${attivo ? "border-[#1a3a5c] bg-[#1a3a5c] text-white" : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"}`}
                >
                  {t}
                </button>
              );
            })}
            <input
              type="text"
              value={nuovoTipo}
              onChange={(e) => setNuovoTipo(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); aggiungiTipo(); } }}
              placeholder="Nuovo tipo…"
              aria-label="Nuovo tipo di attività"
              maxLength={40}
              className="w-40 rounded-full border border-dashed border-neutral-400 px-4 py-2 text-sm outline-none focus:border-[#4a90c4]"
            />
            <button type="button" onClick={aggiungiTipo} disabled={!nuovoTipo.trim()}
              className="rounded-full border border-neutral-300 px-3 py-2 text-sm text-neutral-700 disabled:opacity-40">
              Aggiungi
            </button>
          </div>
          <p className="text-xs text-neutral-400 mt-1">
            Compare accanto al titolo sul sito. Un tipo nuovo resta disponibile per le attività successive.
          </p>
        </div>
      )}

      {/* Luogo + Organizzatori */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Luogo</label>
          <input
            type="text"
            value={form.luogo}
            onChange={(e) => update("luogo", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder={storico ? "Es: Aula Magna, Università di RE" : "Es: Quartiere Santa Croce, Reggio Emilia"}
          />
        </div>
        <div className={storico ? undefined : "hidden"}>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Organizzatori</label>
          <input
            type="text"
            value={form.organizzatori}
            onChange={(e) => update("organizzatori", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
        </div>
      </div>

      {/* Indirizzo completo — usato dal calendar .ics e dall'embed mappa */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Indirizzo</label>
        <input
          type="text"
          value={form.indirizzo}
          onChange={(e) => update("indirizzo", e.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          placeholder={storico ? "Via Pirandello 12, 22100 Como" : "Es: Piazza Prampolini 1, 42121 Reggio Emilia"}
        />
        <p className="text-xs text-neutral-400 mt-1">
          Usato dal calendar .ics e per l'embed mappa.
        </p>
      </div>

      {/* Descrizione breve */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Descrizione breve</label>
        <textarea
          value={form.descrizione}
          onChange={(e) => update("descrizione", e.target.value)}
          rows={3}
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none resize-y"
          placeholder="Breve descrizione per anteprime e SEO"
        />
      </div>

      {/* Contenuto WYSIWYG / Page Builder */}
      <div>
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <label className="text-sm font-semibold text-neutral-700">Contenuto</label>

          {/* Toggle modalità editor: HTML ↔ Blocchi */}
          <div className="flex bg-neutral-100 rounded-lg p-0.5">
            <button type="button" onClick={() => switchEditorMode("html")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                editorMode === "html" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>
              📝 HTML
            </button>
            <button type="button" onClick={() => switchEditorMode("blocks")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                editorMode === "blocks" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>
              🧱 Blocchi
            </button>
          </div>

          <div className="flex bg-neutral-100 rounded-lg p-0.5 ml-auto">
            <button type="button" onClick={() => setContentTab("edit")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                contentTab === "edit" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>
              ✏️ Editor
            </button>
            <button type="button" onClick={() => setContentTab("preview")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                contentTab === "preview" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>
              👁 Anteprima
            </button>
          </div>
        </div>
        <p className="text-[10px] text-neutral-400 mb-2">
          Usa la modalità <strong>Blocchi</strong> per inserire gallery di immagini/video/audio, citazioni, caroselli e slideshow nella pagina evento.
        </p>
        {contentTab === "edit" ? (
          editorMode === "blocks" ? (
            <PageBuilderEditor
              key={builderKey}
              content={form.contenuto}
              onChange={(serialized) => update("contenuto", serialized)}
            />
          ) : (
            <TipTapEditor
              content={form.contenuto}
              onChange={(html) => update("contenuto", html)}
              placeholder="Scrivi la descrizione completa dell'evento…"
            />
          )
        ) : (
          <div className="border border-neutral-200 rounded-lg bg-white p-6 min-h-[300px]">
            {form.contenuto ? (
              isBlockContent(form.contenuto) ? (
                <PageRenderer content={form.contenuto} />
              ) : (
                <div
                  className="prose prose-neutral max-w-none prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4]"
                  dangerouslySetInnerHTML={{ __html: makeImagesResponsive(form.contenuto) }}
                />
              )
            ) : (
              <p className="text-neutral-400 text-center py-8">Nessun contenuto da visualizzare</p>
            )}
          </div>
        )}
      </div>

      {/* I relatori servono a ogni sito: anche un consigliere organizza convegni e incontri. */}
      {(<>
      {/* ── Relatori (autocomplete + crea nuovo) ── */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Relatori</label>

        {/* Tag selezionati */}
        {form.relatoreIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {form.relatoreIds.map((id) => {
              const rel = relatori.find((r) => r.id === id);
              if (!rel) return null;
              return (
                <span
                  key={id}
                  className="inline-flex items-center gap-1 bg-blue-50 border border-blue-200 text-blue-800 text-xs font-medium pl-2.5 pr-1 py-1 rounded-full"
                >
                  {rel.nome}
                  <button
                    type="button"
                    onClick={() => removeRelatore(id)}
                    className="hover:bg-blue-200 rounded-full w-4 h-4 flex items-center justify-center text-blue-500 hover:text-blue-700 transition-colors"
                  >
                    ×
                  </button>
                </span>
              );
            })}
          </div>
        )}

        {/* Input autocomplete */}
        <div ref={relatoreRef} className="relative">
          <input
            type="text"
            value={relatoreQuery}
            onChange={(e) => {
              setRelatoreQuery(e.target.value);
              setRelatoreOpen(true);
            }}
            onFocus={() => setRelatoreOpen(true)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder={relatoriLoading ? "Caricamento relatori…" : "Cerca o aggiungi relatore…"}
            disabled={relatoriLoading}
          />

          {/* Dropdown suggerimenti */}
          {relatoreOpen && relatoreQuery.trim().length > 0 && (
            <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
              {filteredRelatori.length === 0 && exactMatch && (
                <div className="px-4 py-2.5 text-xs text-neutral-400">Già selezionato</div>
              )}
              {filteredRelatori.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => selectRelatore(r.id)}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-neutral-50 transition-colors"
                >
                  {r.nome}
                </button>
              ))}
              {!exactMatch && relatoreQuery.trim() && (
                <button
                  type="button"
                  onClick={createRelatore}
                  disabled={creatingRelatore}
                  className="w-full text-left px-4 py-2 text-sm text-[#4a90c4] font-medium hover:bg-blue-50 transition-colors border-t border-neutral-100 disabled:opacity-50"
                >
                  {creatingRelatore ? "Creazione…" : `+ Crea "${relatoreQuery.trim()}"`}
                </button>
              )}
              {filteredRelatori.length === 0 && !exactMatch && !relatoreQuery.trim() && (
                <div className="px-4 py-2.5 text-xs text-neutral-400">Nessun risultato</div>
              )}
            </div>
          )}
        </div>
      </div>
      </>)}

      {/* Video + Link */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">URL Video</label>
          <input
            type="url"
            value={form.videoUrl}
            onChange={(e) => update("videoUrl", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder="https://youtube.com/watch?v=..."
          />
        </div>
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Link esterno</label>
          <input
            type="url"
            value={form.linkUrl}
            onChange={(e) => update("linkUrl", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
        </div>
      </div>

      {/* Media Upload: Foto + Volantino */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Foto evento</label>
          <div className="flex items-start gap-3">
            {fotoPreview && (
              <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-neutral-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={fotoPreview} alt="Foto" className="w-full h-full object-cover" />
                <button type="button" onClick={() => { setFotoPreview(null); update("fotoMediaId", ""); }}
                  className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">×</button>
              </div>
            )}
            <button type="button" onClick={() => fotoInputRef.current?.click()} disabled={uploadingFoto}
              className="px-3 py-1.5 rounded-lg border border-dashed border-neutral-300 text-xs text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors disabled:opacity-50">
              {uploadingFoto ? "Caricamento…" : fotoPreview ? "Cambia" : "Carica foto"}
            </button>
            <input ref={fotoInputRef} type="file" className="hidden" accept="image/*" onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return;
              setUploadingFoto(true);
              try {
                const media = await api.media.upload(file);
                update("fotoMediaId", String(media.id));
                const url = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
                setFotoPreview(url);
              } catch (err) { setError(err instanceof Error ? err.message : "Errore upload"); }
              finally { setUploadingFoto(false); if (fotoInputRef.current) fotoInputRef.current.value = ""; }
            }} />
          </div>
        </div>
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Volantino/Locandina</label>
          <div className="flex items-start gap-3">
            {volantinoPreview && (
              <div className="relative w-24 h-16 rounded-lg overflow-hidden border border-neutral-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={volantinoPreview} alt="Volantino" className="w-full h-full object-cover" />
                <button type="button" onClick={() => { setVolantinoPreview(null); update("volantinoMediaId", ""); }}
                  className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-[10px] hover:bg-red-600">×</button>
              </div>
            )}
            {!volantinoPreview && form.volantinoMediaId && (
              <span className="text-xs text-neutral-500 py-1">📄 File #{form.volantinoMediaId}</span>
            )}
            <button type="button" onClick={() => volantinoInputRef.current?.click()} disabled={uploadingVolantino}
              className="px-3 py-1.5 rounded-lg border border-dashed border-neutral-300 text-xs text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors disabled:opacity-50">
              {uploadingVolantino ? "Caricamento…" : form.volantinoMediaId ? "Cambia" : "Carica volantino"}
            </button>
            <input ref={volantinoInputRef} type="file" className="hidden" accept="image/*,.pdf" onChange={async (e) => {
              const file = e.target.files?.[0]; if (!file) return;
              setUploadingVolantino(true);
              try {
                const media = await api.media.upload(file);
                update("volantinoMediaId", String(media.id));
                const url = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
                if (media.mimeType?.startsWith("image/")) setVolantinoPreview(url);
                else setVolantinoPreview(null);
              } catch (err) { setError(err instanceof Error ? err.message : "Errore upload"); }
              finally { setUploadingVolantino(false); if (volantinoInputRef.current) volantinoInputRef.current.value = ""; }
            }} />
          </div>
        </div>
      </div>

      {/* Allegati media (V13): video, gallery, foto, PDF, slide, note.
          Richiede uno slug esistente (endpoint REST /eventi/{slug}/media). */}
      <div className="border-t border-neutral-200 pt-5">
        {slug ? (
          <EventoMediaManager slug={slug} />
        ) : (
          <div className="rounded-lg border border-dashed border-neutral-300 bg-neutral-50 p-4 text-xs text-neutral-500">
            <div className="font-semibold text-neutral-600 mb-1">📎 Allegati media</div>
            Potrai aggiungere video (YouTube/URL o file), gallerie di foto, PDF,
            diapositive e note subito dopo aver salvato l&apos;evento.
          </div>
        )}
      </div>

      {storico && (<>
      {/* Opzioni di visualizzazione pagina dettaglio */}
      <div className="border-t border-neutral-200 pt-5">
        <h3 className="text-sm font-semibold text-neutral-700 mb-1">🎨 Visualizzazione pagina</h3>
        <p className="text-xs text-neutral-400 mb-3">
          Come appare la pagina dettaglio dell&apos;evento per questo specifico evento.
        </p>
        <div className="grid sm:grid-cols-3 gap-4 rounded-lg border border-neutral-200 bg-neutral-50 p-4">
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Sidebar &quot;Abbiamo incontrato&quot;</label>
            <select
              value={form.sidebarMode}
              onChange={(e) => update("sidebarMode", e.target.value as "compact" | "full" | "hidden")}
              className="w-full rounded border border-neutral-300 px-2.5 py-1.5 text-sm bg-white focus:border-[#4a90c4] outline-none"
            >
              <option value="compact">📜 Compatta (auto-scroll)</option>
              <option value="full">📋 Versione intera</option>
              <option value="hidden">🚫 Nascosta</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Velocità scroll sidebar</label>
            <select
              value={form.sidebarScrollMs}
              onChange={(e) => update("sidebarScrollMs", Number(e.target.value))}
              disabled={form.sidebarMode !== "compact"}
              className="w-full rounded border border-neutral-300 px-2.5 py-1.5 text-sm bg-white focus:border-[#4a90c4] outline-none disabled:opacity-50"
            >
              <option value={90000}>🏃 Veloce (1.5 min)</option>
              <option value={180000}>🚶 Normale (3 min)</option>
              <option value={240000}>🐢 Lenta (4 min) — default</option>
              <option value={360000}>🐌 Molto lenta (6 min)</option>
              <option value={600000}>💤 Finta statica (10 min)</option>
            </select>
            <p className="text-[10px] text-neutral-400 mt-1">Applicata solo alla modalità compatta.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1">Posizione media nella sidebar</label>
            <select
              value={form.mediaPosition}
              onChange={(e) => update("mediaPosition", e.target.value as "above" | "below" | "hidden")}
              className="w-full rounded border border-neutral-300 px-2.5 py-1.5 text-sm bg-white focus:border-[#4a90c4] outline-none"
            >
              <option value="above">⬆️ Sopra la sidebar (default)</option>
              <option value="below">⬇️ Sotto la sidebar</option>
              <option value="hidden">🚫 Nessun media nella sidebar</option>
            </select>
            <p className="text-[10px] text-neutral-400 mt-1">I media inline nel corpo pagina sono comunque sempre visibili.</p>
          </div>
        </div>
        <p className="mt-2 text-[10px] text-amber-600">
          ⚠️ Per persistere queste opzioni è necessario che il backend le accetti
          nell&apos;API (campi <code>sidebarMode</code>, <code>sidebarScrollMs</code>, <code>mediaPosition</code> in EventoDto/Input). Senza aggiornamento backend, i valori tornano ai default al ricaricamento.
        </p>
      </div>

      {/* Da non perdere */}
      <label className="flex items-center gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={form.daNonPerdere}
          onChange={(e) => update("daNonPerdere", e.target.checked)}
          className="w-4 h-4 rounded border-neutral-300 text-[#1a3a5c] focus:ring-[#4a90c4]"
        />
        <span className="text-sm font-medium text-neutral-700">Da non perdere (in evidenza)</span>
      </label>
      </>)}

      {/* Actions */}
      <div className="flex items-center gap-3 pt-4 border-t border-neutral-200">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#1a3a5c] text-white px-6 py-2.5 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-semibold disabled:opacity-50"
        >
          {saving ? "Salvataggio…" : storico ? (slug ? "Aggiorna evento" : "Crea evento") : slug ? "Aggiorna attività" : "Crea attività"}
        </button>
        <button
          type="button"
          onClick={() => router.push("/admin/eventi")}
          className="px-6 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition-colors"
        >
          Annulla
        </button>
        {slug && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={deleting}
            className="ml-auto bg-red-50 text-red-600 px-5 py-2.5 rounded-lg hover:bg-red-100 border border-red-200 transition-colors text-sm font-medium disabled:opacity-50"
          >
            {deleting ? "Eliminazione…" : "Elimina"}
          </button>
        )}
      </div>
    </form>
  );
}

