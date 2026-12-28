"use client";

/**
 * Modale "Recupera dalla stampa con AI" per un evento.
 *
 * On-demand chiama POST /eventi/{slug}/ai/press-search (riusa la pipeline AI
 * degli approfondimenti: Gemini / Groq / OpenRouter con fallback) e mostra
 * la lista degli articoli candidati. L'editore seleziona quelli rilevanti
 * con i checkbox e clicca "Allega selezionati": ognuno viene allegato come
 * EventoMediaItem con mediaType = PRESS_URL (o quello suggerito dall'AI).
 *
 * Speculare al pulsante "Rigenera contenuto" di ApprofondimentoEditor.
 */

import { useEffect, useMemo, useState } from "react";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import {
  api,
  type EventoMediaItemDto,
  type EventoMediaType,
  type PressCandidateDto,
} from "@/lib/api";

const AI_PROVIDER_BADGE: Record<string, { icon: string; label: string; bg: string; text: string }> = {
  GEMINI:            { icon: "🤖", label: "Gemini",      bg: "bg-blue-100",   text: "text-blue-700" },
  GROQ:              { icon: "🦙", label: "Groq",        bg: "bg-orange-100", text: "text-orange-700" },
  OPENROUTER:        { icon: "🔄", label: "OpenRouter",  bg: "bg-violet-100", text: "text-violet-700" },
  FALLBACK_SCRAPING: { icon: "⚠️", label: "Scraping",    bg: "bg-neutral-100",text: "text-neutral-600" },
};

function AiProviderBadge({ provider }: { provider: string | null | undefined }) {
  if (!provider) return null;
  const badge =
    AI_PROVIDER_BADGE[provider] ?? { icon: "❓", label: provider, bg: "bg-neutral-100", text: "text-neutral-500" };
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold ${badge.bg} ${badge.text}`}
    >
      {badge.icon} {badge.label}
    </span>
  );
}

function confidenceTier(c: number): { label: string; bg: string; text: string } {
  if (c >= 0.8) return { label: "Alta", bg: "bg-emerald-100", text: "text-emerald-700" };
  if (c >= 0.6) return { label: "Media", bg: "bg-amber-100", text: "text-amber-700" };
  return { label: "Bassa", bg: "bg-neutral-100", text: "text-neutral-500" };
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export interface EventoPressAiModalProps {
  slug: string;
  /** Lista degli allegati attualmente presenti, per filtrare i duplicati. */
  existingItems: EventoMediaItemDto[];
  onClose: () => void;
  /** Invocato quando almeno un candidato è stato allegato con successo. */
  onAttached: (count: number) => void;
}

export function EventoPressAiModal({
  slug,
  existingItems,
  onClose,
  onAttached,
}: EventoPressAiModalProps) {
  const { storico } = useSitoAdmin();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aiProvider, setAiProvider] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<PressCandidateDto[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [attaching, setAttaching] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);

  // URL già allegati: i candidati che combaciano vengono mostrati ma marcati
  // come "già presente" e non selezionabili.
  const existingUrls = useMemo(() => {
    const set = new Set<string>();
    existingItems.forEach((it) => {
      if (it.externalUrl) set.add(it.externalUrl.trim().toLowerCase());
    });
    return set;
  }, [existingItems]);

  /** Vero dopo una ricerca allargata: lo dice l'intestazione dell'elenco. */
  const [ampia, setAmpia] = useState(false);

  const runSearch = async (allarga = false) => {
    setAmpia(allarga);
    setLoading(true);
    setError(null);
    setCandidates([]);
    setSelected(new Set());
    setAiProvider(null);
    try {
      const res = await api.eventi.ai.pressSearch(slug, allarga);
      setAiProvider(res.aiProvider ?? null);
      // Guardia difensiva: se il backend non restituisce `candidates` (errore o
      // shape inattesa) usiamo una lista vuota invece di crashare su forEach.
      const list = Array.isArray(res.candidates) ? res.candidates : [];
      // Default: pre-seleziona i candidati con confidence ≥ 0.6 e non duplicati.
      const preSelected = new Set<string>();
      list.forEach((c) => {
        const dup = existingUrls.has(c.url.trim().toLowerCase());
        // Fuori dal sito storico la scelta è di chi rivede: nulla è già spuntato.
        if (storico && !dup && c.confidence >= 0.6) preSelected.add(c.url);
      });
      setCandidates(list);
      setSelected(preSelected);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ricerca AI fallita");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const toggle = (url: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };

  const handleAttach = async () => {
    const toAttach = candidates.filter((c) => selected.has(c.url));
    if (toAttach.length === 0) return;
    setAttaching(true);
    setError(null);
    setProgress({ done: 0, total: toAttach.length });
    let ok = 0;
    for (const c of toAttach) {
      try {
        const mediaType: EventoMediaType =
          c.suggestedType === "PRESS_FILE" ? "PRESS_FILE" : "PRESS_URL";
        await api.eventi.media.attach(slug, {
          mediaType,
          externalUrl: c.url,
          title: c.title || undefined,
          caption: [c.source, c.snippet].filter(Boolean).join(" — ") || undefined,
        });
        ok += 1;
      } catch (err) {
        // Continua con i restanti, ma mostra il primo errore.
        if (!error) setError(err instanceof Error ? err.message : "Errore nell'allegare un articolo");
      } finally {
        setProgress((p) => (p ? { done: p.done + 1, total: p.total } : null));
      }
    }
    setAttaching(false);
    if (ok > 0) onAttached(ok);
    if (ok === toAttach.length) onClose();
  };

  const selectableCount = candidates.filter(
    (c) => !existingUrls.has(c.url.trim().toLowerCase())
  ).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200 px-5 py-4">
          <div>
            <h2 className="text-lg font-bold text-neutral-800 flex items-center gap-2">
              🤖 Rassegna stampa con AI
              <AiProviderBadge provider={aiProvider} />
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {storico
                ? "L'AI cerca articoli pubblicati online relativi a questo evento. Seleziona quelli da allegare."
                : "L'AI cerca, nella rassegna stampa del sito e sul web, articoli sullo stesso fatto. Spunta solo quelli che c'entrano davvero."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={attaching}
            className="text-neutral-400 hover:text-neutral-700 text-xl leading-none px-2 disabled:opacity-50"
            aria-label="Chiudi"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3">
          {loading && (
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-800 flex items-center gap-3">
              <span className="inline-block w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              <span>
                Ricerca articoli in corso… L&apos;operazione può richiedere 20-40 secondi.
              </span>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              {error}
            </div>
          )}

          {!loading && !error && candidates.length === 0 && (
            <div className="text-sm text-neutral-500 italic py-6 text-center">
              {storico ? "Nessun articolo trovato dall'AI per questo evento." : ampia
                ? "Nessun articolo nemmeno allargando la ricerca."
                : "Nessun articolo pertinente trovato. Con «Allarga la ricerca», qui sotto, i criteri diventano meno severi."}
            </div>
          )}

          {!loading && candidates.length > 0 && (
            <ul className="space-y-2">
              {candidates.map((c) => {
                const dup = existingUrls.has(c.url.trim().toLowerCase());
                const tier = confidenceTier(c.confidence);
                const isChecked = selected.has(c.url);
                return (
                  <li
                    key={c.url}
                    className={`rounded-lg border p-3 flex gap-3 items-start ${
                      dup ? "border-neutral-200 bg-neutral-50 opacity-60" : "border-neutral-200 bg-white"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={dup || attaching}
                      onChange={() => toggle(c.url)}
                      className="mt-1 w-4 h-4 accent-[#1a3a5c]"
                    />
                    {c.thumbnailUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={c.thumbnailUrl}
                        alt=""
                        className="w-14 h-14 rounded object-cover border border-neutral-200 flex-shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded bg-neutral-100 border border-neutral-200 flex items-center justify-center text-2xl flex-shrink-0">
                        {c.suggestedType === "PRESS_FILE" ? "🗞" : "📰"}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-0.5">
                        <span
                          className={`text-[10px] uppercase font-semibold px-1.5 py-0.5 rounded ${tier.bg} ${tier.text}`}
                          title={`Confidence ${(c.confidence * 100).toFixed(0)}%`}
                        >
                          {tier.label} · {(c.confidence * 100).toFixed(0)}%
                        </span>
                        {c.source && (
                          <span className="text-[11px] font-medium text-neutral-600">{c.source}</span>
                        )}
                        {!c.source && (
                          <span className="text-[11px] text-neutral-500">{hostOf(c.url)}</span>
                        )}
                        {c.publishedAt && (
                          <span className="text-[11px] text-neutral-400">
                            {new Date(c.publishedAt).toLocaleDateString("it-IT")}
                          </span>
                        )}
                        {dup && (
                          <span className="text-[10px] uppercase font-semibold bg-neutral-200 text-neutral-600 px-1.5 py-0.5 rounded">
                            già allegato
                          </span>
                        )}
                      </div>
                      <a
                        href={c.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-[#1a3a5c] hover:underline break-words"
                      >
                        {c.title || c.url}
                      </a>
                      {c.snippet && (
                        <p className="text-xs text-neutral-500 mt-0.5 line-clamp-3">{c.snippet}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-neutral-200 px-5 py-3 flex items-center justify-between gap-3 bg-neutral-50">
          <div className="text-xs text-neutral-500">
            {loading
              ? "…"
              : `${selected.size} selezionat${selected.size === 1 ? "o" : "i"} su ${selectableCount} disponibil${selectableCount === 1 ? "e" : "i"}`}
            {progress && attaching && (
              <span className="ml-2 text-blue-600">
                · allegando {progress.done}/{progress.total}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void runSearch(false)}
              disabled={loading || attaching}
              className="text-xs text-neutral-600 hover:text-[#1a3a5c] hover:bg-neutral-100 px-3 py-2 rounded-lg disabled:opacity-50"
            >
              🔁 Ricerca di nuovo
            </button>
            {!storico && (
              <button
                type="button"
                onClick={() => void runSearch(true)}
                disabled={loading || attaching}
                title="Periodo più lungo e criteri meno severi: può proporre anche articoli solo vicini al tema"
                className={`text-xs px-3 py-2 rounded-lg border disabled:opacity-50 ${ampia ? "border-[#1a3a5c] bg-[#1a3a5c] text-white" : "border-neutral-300 text-neutral-700 hover:bg-neutral-100"}`}
              >
                🔎 Allarga la ricerca
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              disabled={attaching}
              className="text-sm text-neutral-600 hover:text-neutral-800 px-3 py-2 disabled:opacity-50"
            >
              Annulla
            </button>
            <button
              type="button"
              onClick={handleAttach}
              disabled={loading || attaching || selected.size === 0}
              className="bg-[#1a3a5c] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#2a5a8c] disabled:opacity-50"
            >
              {attaching ? "Allegando…" : `Allega ${selected.size > 0 ? `(${selected.size})` : "selezionati"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

