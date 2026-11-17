"use client";

/**
 * Modal "Certifica come correzione".
 *
 * Mostra un diff compatto tra i valori proposti dall'AI (ricavati dal
 * campo aiSuggestionJson dell'approfondimento) e i valori attuali del
 * form, con un textarea per la nota editoriale obbligatoria.
 *
 * Al submit chiama {@code api.approfondimenti.submitAiCorrection}, che
 * applica le modifiche al record E scrive una riga in
 * {@code ai_correction_memory} con embedding: questa riga servira' come
 * few-shot RAG nei prompt AI dei futuri articoli simili, chiudendo il
 * loop di feedback.
 *
 * Il modal e' "dumb": non legge l'approfondimento dal server — riceve i
 * valori correnti dal padre (l'editor). Si limita a:
 *   1. renderizzare il diff (AI vs corrente, per-campo);
 *   2. raccogliere la nota;
 *   3. chiamare l'API;
 *   4. notificare il successo (onSuccess riceve l'id della correzione
 *      salvata, utile per un eventuale toast / navigazione).
 */

import { useMemo, useState } from "react";
import { api, type AiCorrectionRequest, type AiSuggestion } from "@/lib/api";

export interface CertifyCorrectionCurrent {
  titolo: string;
  contenuto: string;
  fonte: string;
  /** Autori in forma di array (gia' splittati / trimmati dal padre). */
  autori: string[];
  /** ISO date (YYYY-MM-DD). */
  data: string;
}

export interface CertifyCorrectionModalProps {
  /** Id dell'approfondimento target. */
  approfondimentoId: number;
  /** Valori correnti (post-edit) che l'editore vuole certificare. */
  current: CertifyCorrectionCurrent;
  /** Proposta AI originale, gia' parsata da aiSuggestionJson. Puo' essere null. */
  aiSuggestion: AiSuggestion | null;
  /** Chiusura richiesta dall'utente (click backdrop, ESC, cancel). */
  onClose: () => void;
  /** Chiamato dopo submit OK. Riceve l'id della riga {@code ai_correction_memory}. */
  onSuccess: (correctionMemoryId: number) => void;
}

/** Stringa normalizzata per confronti (trim + collapse whitespace). */
function norm(s: string | null | undefined): string {
  return (s ?? "").replace(/\s+/g, " ").trim();
}

/** Estrae un valore stringa da un campo AiSuggestion (gestisce null/undefined). */
function aiStr(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "string") return v;
  return String(v);
}

/** Normalizza la data AI a YYYY-MM-DD (il campo puo' arrivare in formati vari). */
function aiDate(v: unknown): string {
  const s = aiStr(v);
  if (!s) return "";
  // Se e' gia' ISO (YYYY-MM-DD o con time), taglia ai primi 10 char
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return s;
}

/** Converte il campo autori dell'AiSuggestion in array normalizzato. */
function aiAutoriArray(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => String(x).trim()).filter(Boolean);
  if (typeof v === "string") {
    return v.split(",").map((x) => x.trim()).filter(Boolean);
  }
  return [];
}

type FieldKey = "titolo" | "contenuto" | "fonte" | "autori" | "data";

interface FieldDiff {
  key: FieldKey;
  label: string;
  icon: string;
  aiValue: string;
  currentValue: string;
  changed: boolean;
  /** Se true, la riga e' stata spuntata per essere inclusa nel payload. */
  enabled: boolean;
}

/* Troncatura visiva per contenuti lunghi (contenuto HTML). */
function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + "…";
}

/* Strip HTML tags *solo per la preview* nel diff — il payload mantiene l'HTML. */
function stripHtml(s: string): string {
  return s.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export function CertifyCorrectionModal({
  approfondimentoId,
  current,
  aiSuggestion,
  onClose,
  onSuccess,
}: CertifyCorrectionModalProps) {
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ricava valori AI originali normalizzati
  const ai = useMemo(() => {
    const s = aiSuggestion ?? {};
    return {
      titolo: aiStr(s.titolo),
      contenuto: aiStr(s.contenuto),
      fonte: aiStr(s.fonte),
      autori: aiAutoriArray(s.autori),
      data: aiDate(s.data ?? s.dataArticolo),
    };
  }, [aiSuggestion]);

  // Costruisce il diff per-campo.
  const initialDiffs: FieldDiff[] = useMemo(() => {
    const mk = (
      key: FieldKey,
      label: string,
      icon: string,
      aiValue: string,
      currentValue: string,
    ): FieldDiff => {
      const changed = norm(aiValue) !== norm(currentValue);
      return { key, label, icon, aiValue, currentValue, changed, enabled: changed };
    };
    return [
      mk("titolo",    "Titolo",     "📝", ai.titolo,              current.titolo),
      mk("autori",    "Autori",     "✍️", ai.autori.join(", "),   current.autori.join(", ")),
      mk("data",      "Data",       "📅", ai.data,                current.data),
      mk("fonte",     "Fonte",      "🔗", ai.fonte,               current.fonte),
      mk("contenuto", "Contenuto",  "📄", ai.contenuto,           current.contenuto),
    ];
  }, [ai, current]);

  const [diffs, setDiffs] = useState<FieldDiff[]>(initialDiffs);

  const toggleEnabled = (key: FieldKey) => {
    setDiffs((prev) => prev.map((d) => (d.key === key ? { ...d, enabled: !d.enabled } : d)));
  };

  const changedCount = diffs.filter((d) => d.changed).length;
  const enabledCount = diffs.filter((d) => d.enabled).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!note.trim()) {
      setError("La nota editoriale e' obbligatoria: serve a insegnare al modello *perche'* la correzione e' stata fatta.");
      return;
    }

    // Costruisci il payload: solo i campi abilitati vengono inviati.
    // I campi non abilitati restano null → il backend non li modifica e
    // li registra come "non corretti" nella memoria.
    const payload: AiCorrectionRequest = { note: note.trim() };
    for (const d of diffs) {
      if (!d.enabled) continue;
      switch (d.key) {
        case "titolo":    payload.titolo    = current.titolo || null; break;
        case "contenuto": payload.contenuto = current.contenuto || null; break;
        case "fonte":     payload.fonte     = current.fonte || null; break;
        case "autori":    payload.autori    = current.autori; break;
        case "data":      payload.data      = current.data || null; break;
      }
    }

    setSubmitting(true);
    try {
      const res = await api.approfondimenti.submitAiCorrection(approfondimentoId, payload);
      onSuccess(res.correctionMemoryId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore durante l'invio della correzione.");
    } finally {
      setSubmitting(false);
    }
  };

  const hasAi = !!aiSuggestion;

  return (
    <div
      // p-2 su mobile (al posto di p-4): la modal e' gia' larga 95vw, dare
      // ulteriori 32px di padding lateral riduce ancora lo spazio utile.
      // Cfr. AUDIT_MOBILE_ADMIN.md fix #4.
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={(e) => { if (e.target === e.currentTarget && !submitting) onClose(); }}
    >
      {/*
        max-w-[95vw] e' un hard limit difensivo: senza questo, su un viewport
        molto stretto (es. 320px) la modal poteva estendersi oltre i bordi
        per via di contenuti interni con whitespace-pre-wrap. Su sm+ il
        max-w-3xl (768px) ha la priorita'.
      */}
      <div className="bg-white rounded-xl sm:rounded-2xl shadow-2xl w-full max-w-[95vw] sm:max-w-3xl max-h-[95vh] sm:max-h-[90vh] flex flex-col">
        {/* Header — padding ridotto su mobile, titolo piu' compatto */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-neutral-200 bg-gradient-to-r from-purple-50 to-indigo-50 rounded-t-xl sm:rounded-t-2xl">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-purple-900 flex items-center gap-2">
              🎓 <span className="truncate">Certifica come correzione</span>
            </h2>
            {/* Sottotitolo: nascosto su mobile per liberare spazio verticale.
                L'utente che apre la modal sa gia' cosa sta facendo. */}
            <p className="hidden sm:block text-xs text-purple-700/80 mt-0.5">
              Le modifiche diventeranno un esempio di training per i prossimi articoli simili.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            // 44x44 touch target su mobile (al posto del piccolo "✕" di prima).
            className="ml-2 shrink-0 w-11 h-11 sm:w-auto sm:h-auto flex items-center justify-center text-neutral-400 hover:text-neutral-600 text-xl leading-none disabled:opacity-40"
            aria-label="Chiudi"
          >
            ✕
          </button>
        </div>

        {/* Body (scrollable) — padding ridotto su mobile */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-3 sm:space-y-4">
          {!hasAi && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-800">
              ⚠ Non e' disponibile una proposta AI originale per questo approfondimento.
              La correzione verra' comunque registrata, ma senza valori AI di confronto
              non costituira' un esempio di "correzione" nel senso stretto (restera'
              come audit trail).
            </div>
          )}

          {hasAi && changedCount === 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-xs text-blue-800">
              ℹ Nessun campo risulta modificato rispetto alla proposta AI. Puoi comunque
              certificare questa versione (verra' registrata come "AI corretta al primo colpo",
              utile come esempio positivo).
            </div>
          )}

          {/* Summary bar */}
          {hasAi && (
            <div className="flex items-center gap-3 text-xs text-neutral-600 bg-neutral-50 border border-neutral-200 rounded-lg px-3 py-2">
              <span>
                <strong className="text-purple-700">{changedCount}</strong> campi modificati
              </span>
              <span className="text-neutral-300">•</span>
              <span>
                <strong className="text-emerald-700">{enabledCount}</strong> inclusi nella correzione
              </span>
              <span className="text-neutral-300">•</span>
              <span className="text-[11px] text-neutral-500">
                Deseleziona un campo se la modifica non dipende dall&apos;AI
              </span>
            </div>
          )}

          {/* Diff per-campo */}
          <div className="space-y-2">
            {diffs.map((d) => (
              <DiffRow key={d.key} diff={d} onToggle={() => toggleEnabled(d.key)} />
            ))}
          </div>

          {/* Note editoriale (obbligatoria) */}
          <div>
            <label className="block text-sm font-semibold text-neutral-700 mb-1">
              Nota editoriale *
              <span className="ml-2 text-[11px] font-normal text-neutral-500">
                Perche' questa correzione? (verra' inclusa nel prompt AI come esempio)
              </span>
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="Es: Il titolo proposto era sensazionalista — riformulato in stile neutro. La data si riferiva alla pubblicazione online, non all'evento."
              className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-purple-400 focus:ring-1 focus:ring-purple-400 outline-none resize-none"
              disabled={submitting}
              required
            />
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-xs">
              {error}
            </div>
          )}
        </form>

        {/* Footer
            Su mobile: bottoni full-width impilati con il bottone primario in
            alto (pollice piu' a portata sulla parte bassa dello schermo) e
            tap target ~44px. Su sm+: layout originale a destra. */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-neutral-200 bg-neutral-50 rounded-b-xl sm:rounded-b-2xl flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="px-4 py-2.5 sm:py-2 rounded-lg border border-neutral-300 text-sm text-neutral-600 hover:bg-white disabled:opacity-40"
          >
            Annulla
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || !note.trim()}
            className="px-5 py-2.5 sm:py-2 rounded-lg bg-purple-600 text-white text-sm font-semibold hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? (
              <>
                <span className="inline-block w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Salvataggio…
              </>
            ) : (
              <>🎓 Certifica correzione</>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Riga diff per singolo campo ──────────────────────────────── */

function DiffRow({ diff, onToggle }: { diff: FieldDiff; onToggle: () => void }) {
  const isContent = diff.key === "contenuto";
  const aiPreview = isContent ? truncate(stripHtml(diff.aiValue), 400) : diff.aiValue;
  const curPreview = isContent ? truncate(stripHtml(diff.currentValue), 400) : diff.currentValue;

  // Tab attiva su mobile: di default mostriamo il valore "Corretto" (il
  // risultato che verra' inviato). L'utente puo' switchare a "AI" per vedere
  // cosa il modello aveva proposto. Su sm+ mostriamo entrambe le colonne.
  // Cfr. AUDIT_MOBILE_ADMIN.md fix #4.
  const [mobileTab, setMobileTab] = useState<"ai" | "current">("current");

  return (
    <div
      className={`rounded-lg border transition-colors ${
        diff.changed
          ? diff.enabled
            ? "border-purple-300 bg-purple-50/40"
            : "border-neutral-200 bg-neutral-50/40 opacity-60"
          : "border-neutral-200 bg-white"
      }`}
    >
      <div className="flex items-center justify-between px-3 py-2 border-b border-inherit gap-2 flex-wrap">
        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
          <input
            type="checkbox"
            checked={diff.enabled}
            onChange={onToggle}
            disabled={!diff.changed}
            className="rounded border-neutral-300 text-purple-600 focus:ring-purple-400 disabled:opacity-40 w-4 h-4 shrink-0"
          />
          <span className="text-sm font-semibold text-neutral-700">
            {diff.icon} {diff.label}
          </span>
          {diff.changed ? (
            <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full font-semibold">
              modificato
            </span>
          ) : (
            <span className="text-[10px] bg-neutral-100 text-neutral-500 px-1.5 py-0.5 rounded-full">
              invariato
            </span>
          )}
        </label>

        {/* Tab switcher mobile-only (visibile solo se il campo e' modificato:
            quando e' invariato non c'e' nulla da confrontare). */}
        {diff.changed && (
          <div className="sm:hidden inline-flex rounded-md border border-neutral-300 overflow-hidden text-[10px] font-semibold">
            <button
              type="button"
              onClick={() => setMobileTab("ai")}
              className={`px-2 py-1 transition-colors ${
                mobileTab === "ai"
                  ? "bg-purple-600 text-white"
                  : "bg-white text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              🤖 AI
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("current")}
              className={`px-2 py-1 border-l border-neutral-300 transition-colors ${
                mobileTab === "current"
                  ? "bg-emerald-600 text-white"
                  : "bg-white text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              ✓ Corretto
            </button>
          </div>
        )}
      </div>

      {/* Desktop: side-by-side. Mobile: una sola colonna controllata da mobileTab.
          Per i campi invariati mostriamo solo il valore "Corretto" su mobile
          (non c'e' differenza, sprechiamo meno spazio). */}
      <div className="hidden sm:grid sm:grid-cols-2 sm:divide-x divide-neutral-200">
        <div className="p-3 space-y-1">
          <div className="text-[10px] font-bold uppercase text-purple-600 tracking-wide">🤖 Proposta AI</div>
          <div className="text-xs text-neutral-700 whitespace-pre-wrap break-words min-h-[1.5em]">
            {aiPreview || <span className="italic text-neutral-400">— vuoto —</span>}
          </div>
        </div>
        <div className="p-3 space-y-1">
          <div className="text-[10px] font-bold uppercase text-emerald-600 tracking-wide">✓ Corretto</div>
          <div className="text-xs text-neutral-800 whitespace-pre-wrap break-words min-h-[1.5em]">
            {curPreview || <span className="italic text-neutral-400">— vuoto —</span>}
          </div>
        </div>
      </div>

      <div className="sm:hidden p-3 space-y-1">
        {(diff.changed && mobileTab === "ai") ? (
          <>
            <div className="text-[10px] font-bold uppercase text-purple-600 tracking-wide">🤖 Proposta AI</div>
            <div className="text-xs text-neutral-700 whitespace-pre-wrap break-words min-h-[1.5em]">
              {aiPreview || <span className="italic text-neutral-400">— vuoto —</span>}
            </div>
          </>
        ) : (
          <>
            <div className="text-[10px] font-bold uppercase text-emerald-600 tracking-wide">✓ Corretto</div>
            <div className="text-xs text-neutral-800 whitespace-pre-wrap break-words min-h-[1.5em]">
              {curPreview || <span className="italic text-neutral-400">— vuoto —</span>}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
