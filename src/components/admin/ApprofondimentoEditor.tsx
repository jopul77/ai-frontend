"use client";

import type * as React from "react";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { TipTapEditor } from "@/components/admin/TipTapEditor";
import {
  api,
  type CategoryDto,
  type ApprofondimentoInput,
  type ApprofondimentoStatus,
  type ApprofondimentoDto,
  type AiFeedbackDto,
  type AiFeedbackSummary,
  type AiSuggestion,
  parseAiSuggestion,
  parseScoreDetails,
} from "@/lib/api";
import { makeImagesResponsive } from "@/lib/sanitize-html";
import { resolveMediaUrl, resolveExternalUrl, isMediaPlaceholderUrl } from "@/lib/media-url";
import { ScoreBreakdown } from "@/components/admin/ScoreBreakdown";
import { CertifyCorrectionModal } from "@/components/admin/CertifyCorrectionModal";
import { SocialPublishButtons } from "@/components/admin/SocialPublishButtons";
import {
  isScreenshotMedia,
  getHeroImagePreference,
  setHeroImagePreference,
  type HeroImagePreference,
} from "@/lib/hero-image-preference";

const STATUS_BADGE: Record<string, { bg: string; text: string; label: string }> = {
  PROPOSED: { bg: "bg-amber-100 border-amber-300", text: "text-amber-700", label: "Proposto" },
  PUBLISHED: { bg: "bg-emerald-100 border-emerald-300", text: "text-emerald-700", label: "Pubblicato" },
  REJECTED: { bg: "bg-red-100 border-red-300", text: "text-red-700", label: "Rifiutato" },
  DRAFT: { bg: "bg-neutral-100 border-neutral-300", text: "text-neutral-600", label: "Bozza" },
};

const AI_PROVIDER_BADGE: Record<string, { icon: string; label: string; bg: string; text: string }> = {
  GEMINI:            { icon: "🤖", label: "Gemini",      bg: "bg-blue-100",   text: "text-blue-700" },
  GROQ:              { icon: "🦙", label: "Groq",        bg: "bg-orange-100", text: "text-orange-700" },
  OPENROUTER:        { icon: "🔄", label: "OpenRouter",  bg: "bg-violet-100", text: "text-violet-700" },
  FALLBACK_SCRAPING: { icon: "⚠️", label: "Scraping",    bg: "bg-neutral-100",text: "text-neutral-600" },
};

function AiProviderBadge({ provider }: { provider: string | null | undefined }) {
  if (!provider) return null;
  const badge = AI_PROVIDER_BADGE[provider] ?? { icon: "❓", label: provider, bg: "bg-neutral-100", text: "text-neutral-500" };
  return (
    <span className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold ${badge.bg} ${badge.text}`}>
      {badge.icon} {badge.label}
    </span>
  );
}

/**
 * Textarea che si auto-espande in altezza al crescere del contenuto. Usata
 * per il titolo dell'approfondimento (e in generale per i campi "stringa
 * lunga" che vogliamo mostrare per intero senza scrollbar interna). Mantiene
 * comunque resize-y manuale come override per l'editore. Riallinea l'altezza
 * anche quando il valore cambia da fuori (es. "Usa proposta AI"), via
 * useEffect su `value`.
 */
type AutoGrowTextareaProps = Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "ref" | "value" | "onChange"
> & {
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  minRows?: number;
};

function AutoGrowTextarea({ value, onChange, minRows = 2, className = "", style, ...rest }: AutoGrowTextareaProps) {
  const ref = useRef<HTMLTextAreaElement | null>(null);
  const resize = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, []);
  useEffect(() => { resize(); }, [value, resize]);
  return (
    <textarea
      ref={ref}
      value={value}
      onChange={(e) => { onChange(e); resize(); }}
      onInput={resize}
      rows={minRows}
      className={className}
      style={{ overflow: "hidden", ...style }}
      {...rest}
    />
  );
}

/**
 * Valori "form-local" per il descriptionSource. L'editor collassa i 7+
 * valori che il backend può emettere (AI_SUGGESTION, AI_WITH_CITATION,
 * AI_NO_CITATION, AI_TRUNCATED, AI_LOW_CONFIDENCE, TEXT_EXTRACT, MANUAL) su
 * tre scelte utente: "prendo la proposta AI", "prendo l'estratto raw",
 * "scrivo a mano". Il valore originale viene preservato in
 * {@code originalData.descriptionSource} per i badge, mentre qui teniamo
 * solo la selezione corrente.
 */
type DescriptionSource = "AI_SUGGESTION" | "TEXT_EXTRACT" | "MANUAL";

/**
 * Valori "backend-raw" che il server può effettivamente restituire su
 * {@code ApprofondimentoDto.descriptionSource}. Include i legacy e i nuovi
 * post-C1 (≤ 600 char con citazione verbatim).
 */
type BackendDescriptionSource =
  | "AI_SUGGESTION"
  | "AI_WITH_CITATION"
  | "AI_NO_CITATION"
  | "AI_TRUNCATED"
  | "AI_LOW_CONFIDENCE"
  | "TEXT_EXTRACT"
  | "MANUAL";

/** Metadati visivi per ogni valore di descriptionSource lato backend. */
const DESCRIPTION_SOURCE_META: Record<
  BackendDescriptionSource,
  { label: string; icon: string; tone: "ai" | "warn" | "err" | "ok" | "manual"; hint: string }
> = {
  AI_SUGGESTION: {
    label: "AI (legacy)",
    icon: "🤖",
    tone: "ai",
    hint: "Proposta AI pre-C1: contenuto generato senza validazione citazione.",
  },
  AI_WITH_CITATION: {
    label: "AI + citazione",
    icon: "✅",
    tone: "ok",
    hint: "Contenuto ≤ 600 char con citazione verbatim verificata contro body/OCR.",
  },
  AI_NO_CITATION: {
    label: "AI senza citazione",
    icon: "⚠️",
    tone: "warn",
    hint: "Contenuto generato ma nessuna citazione verbatim verificabile: rileggi prima di pubblicare.",
  },
  AI_TRUNCATED: {
    label: "AI troncato",
    icon: "✂️",
    tone: "warn",
    hint: "Il contenuto AI è stato troncato al limite dei 600 char. Controlla che finisca in modo sensato.",
  },
  AI_LOW_CONFIDENCE: {
    label: "AI low confidence",
    icon: "⚠️",
    tone: "err",
    hint: "Estrazione povera (paywall/SPA/pagina vuota): contenuto poco affidabile, considera la revisione manuale.",
  },
  TEXT_EXTRACT: { label: "Estratto", icon: "📰", tone: "manual", hint: "Primi 500 char del testo estratto." },
  MANUAL:       { label: "Manuale", icon: "✍️", tone: "manual", hint: "Scritto a mano dall'editore." },
};

/** Mapping tone → classi Tailwind. */
const DESCRIPTION_SOURCE_CLASSES: Record<
  "ai" | "warn" | "err" | "ok" | "manual",
  { bg: string; text: string }
> = {
  ai:     { bg: "bg-purple-50",  text: "text-purple-700" },
  ok:     { bg: "bg-emerald-50", text: "text-emerald-700" },
  warn:   { bg: "bg-amber-50",   text: "text-amber-700" },
  err:    { bg: "bg-red-50",     text: "text-red-700" },
  manual: { bg: "bg-neutral-100", text: "text-neutral-600" },
};

function descriptionSourceBadgeProps(source: string | null | undefined) {
  if (!source) return null;
  const meta = DESCRIPTION_SOURCE_META[source as BackendDescriptionSource];
  if (!meta) return null;
  return { meta, classes: DESCRIPTION_SOURCE_CLASSES[meta.tone] };
}

interface ApprofondimentoForm {
  titolo: string;
  slug: string;
  data: string;
  contenuto: string;
  fonte: string;
  urlEsterna: string;
  autori: string;
  categoryIds: number[];
  status: string;
  descriptionSource: DescriptionSource;
  detailImageMode: "HIDDEN" | "FULL" | "CENTERED";
}

const EMPTY: ApprofondimentoForm = {
  titolo: "", slug: "", data: new Date().toISOString().slice(0, 10),
  contenuto: "", fonte: "", urlEsterna: "", autori: "", categoryIds: [],
  status: "DRAFT", descriptionSource: "MANUAL", detailImageMode: "HIDDEN",
};

/* ── AI Score Panel (from existing feedback) ──────────────────── */

function AiScorePanel({ feedbackList, latestSummary, aiProvider }: { feedbackList: AiFeedbackDto[]; latestSummary?: AiFeedbackSummary | null; aiProvider?: string | null }) {
  const scored = feedbackList.filter((f) => f.autoScore != null);

  // Fallback to latestAiFeedback from DTO if no feedback list loaded yet
  const avgAuto = scored.length > 0
    ? scored.reduce((s, f) => s + (f.autoScore ?? 0), 0) / scored.length
    : latestSummary?.autoScore ?? null;
  const avgCombinedScore = scored.length > 0
    ? (() => { const c = scored.filter((f) => f.combinedScore != null); return c.length > 0 ? c.reduce((s, f) => s + (f.combinedScore ?? 0), 0) / c.length : null; })()
    : latestSummary?.combinedScore ?? null;

  if (avgAuto === null) return null;

  const latest = scored.length > 0 ? scored[scored.length - 1] : null;
  const detailsJson = latest?.scoreDetails ?? latestSummary?.scoreDetails;
  const details = parseScoreDetails(detailsJson);

  const latestAiSim = latest?.similarityAiVsPublished ?? latestSummary?.similarityAiVsPublished;
  const latestExSim = latest?.similarityExtractVsPublished ?? latestSummary?.similarityExtractVsPublished;

  // Sorgente del breakdown v2: prima il feedback più recente della lista, poi
  // il summary del DTO se il fetch della lista non è ancora avvenuto. Così il
  // pannello mostra le barre per-campo anche al primo paint.
  const breakdownSource: Parameters<typeof ScoreBreakdown>[0]["feedback"] | null =
    latest ?? latestSummary ?? null;
  const hasV2Breakdown =
    !!breakdownSource &&
    (breakdownSource.scoringVersion === "v2" ||
      breakdownSource.scoreTitolo != null ||
      breakdownSource.scoreAutori != null ||
      breakdownSource.scoreData != null ||
      breakdownSource.scoreFonte != null ||
      breakdownSource.scoreContenuto != null ||
      breakdownSource.requiresReview === true);

  // Score is 0–10
  const scoreColor = (s: number) => s >= 7 ? "text-emerald-600" : s >= 4 ? "text-amber-600" : "text-red-600";
  const pctBar = (v: number, max = 1) => Math.min(100, Math.round((v / max) * 100));
  const simColor = (v: number) => v >= 0.7 ? "bg-emerald-400" : v >= 0.4 ? "bg-amber-400" : "bg-red-400";

  return (
    <div className="bg-gradient-to-br from-purple-50 to-blue-50 border border-purple-200 rounded-xl p-4 space-y-3">
      <h4 className="text-sm font-bold text-purple-800 flex items-center gap-2">Performance AI <AiProviderBadge provider={aiProvider} /></h4>

      {/* Scores row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white rounded-lg p-3 text-center">
          <div className={`text-2xl font-bold ${scoreColor(avgAuto)}`}>{avgAuto.toFixed(1)}</div>
          <div className="text-[10px] text-neutral-500 uppercase font-semibold">Auto Score /10</div>
        </div>
        {avgCombinedScore !== null && (
          <div className="bg-white rounded-lg p-3 text-center">
            <div className={`text-2xl font-bold ${scoreColor(avgCombinedScore)}`}>{avgCombinedScore.toFixed(1)}</div>
            <div className="text-[10px] text-neutral-500 uppercase font-semibold">Combined /10</div>
          </div>
        )}
        {details?.dateAccuracy !== undefined && (
          <div className="bg-white rounded-lg p-3 text-center">
            <div className={`text-2xl font-bold ${details.dateAccuracy ? "text-emerald-600" : "text-red-600"}`}>
              {details.dateAccuracy ? "✓" : "✕"}
            </div>
            <div className="text-[10px] text-neutral-500 uppercase font-semibold">Data Corretta</div>
          </div>
        )}
        {details?.authorAccuracy !== undefined && (
          <div className="bg-white rounded-lg p-3 text-center">
            <div className={`text-2xl font-bold ${details.authorAccuracy ? "text-emerald-600" : "text-red-600"}`}>
              {details.authorAccuracy ? "✓" : "✕"}
            </div>
            <div className="text-[10px] text-neutral-500 uppercase font-semibold">Autori Corretti</div>
          </div>
        )}
      </div>

      {/* v2 breakdown per-campo: una barra 0-100% per titolo/autori/data/fonte/contenuto.
          Evita il bias del "numero unico" e rende visibile *quale* campo ha abbassato lo score. */}
      {hasV2Breakdown && breakdownSource && (
        <div className="bg-white rounded-lg p-3">
          <ScoreBreakdown feedback={breakdownSource} />
        </div>
      )}

      {/* Semantic similarity bars */}
      {(latestAiSim != null || latestExSim != null || details?.vectorSimilarity != null || details?.extractSimilarity != null) && (
        <div className="bg-white rounded-lg p-3 space-y-2">
          <div className="text-xs font-semibold text-purple-700 mb-1">Similarità Semantica</div>
          {(() => {
            const aiSim = latestAiSim ?? details?.vectorSimilarity;
            const exSim = latestExSim ?? details?.extractSimilarity;
            return (
              <>
                {aiSim != null && (
                  <div>
                    <div className="flex justify-between text-[10px] text-neutral-600 mb-0.5">
                      <span>AI vs Pubblicato</span>
                      <span className="font-semibold">{(aiSim * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${simColor(aiSim)}`} style={{ width: `${pctBar(aiSim)}%` }} />
                    </div>
                  </div>
                )}
                {exSim != null && (
                  <div>
                    <div className="flex justify-between text-[10px] text-neutral-600 mb-0.5">
                      <span>Estratto vs Pubblicato</span>
                      <span className="font-semibold">{(exSim * 100).toFixed(1)}%</span>
                    </div>
                    <div className="h-2 bg-neutral-100 rounded-full overflow-hidden">
                      <div className={`h-full rounded-full ${simColor(exSim)}`} style={{ width: `${pctBar(exSim)}%` }} />
                    </div>
                  </div>
                )}
                {details?.extract_better_than_ai && (
                  <div className="text-[10px] text-amber-700 bg-amber-50 rounded px-2 py-1 font-medium">
                    ⚠ L&apos;estratto è più simile al pubblicato rispetto alla proposta AI
                  </div>
                )}
              </>
            );
          })()}
          {details?.title_similarity != null && (
            <div>
              <div className="flex justify-between text-[10px] text-neutral-600 mb-0.5">
                <span>Titolo (Jaccard)</span>
                <span className="font-semibold">{(details.title_similarity * 100).toFixed(0)}%</span>
              </div>
              <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${simColor(details.title_similarity)}`} style={{ width: `${pctBar(details.title_similarity)}%` }} />
              </div>
            </div>
          )}
          {details?.content_jaccard != null && (
            <div>
              <div className="flex justify-between text-[10px] text-neutral-600 mb-0.5">
                <span>Contenuto (Jaccard fallback)</span>
                <span className="font-semibold">{(details.content_jaccard * 100).toFixed(0)}%</span>
              </div>
              <div className="h-1.5 bg-neutral-100 rounded-full overflow-hidden">
                <div className={`h-full rounded-full ${simColor(details.content_jaccard)}`} style={{ width: `${pctBar(details.content_jaccard)}%` }} />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Penalties */}
      {details?.penalties && details.penalties.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <div className="text-xs font-semibold text-red-700 mb-1">⚠ Penalità:</div>
          <ul className="text-xs text-red-600 space-y-0.5">
            {details.penalties.map((p, i) => <li key={i}>• {p}</li>)}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ── Content Source Switcher ───────────────────────────────────── */

function ContentSourceSwitcher({
  aiSuggestion, textExtract, currentSource, onSelect,
}: {
  aiSuggestion: AiSuggestion | null;
  textExtract: string | null;
  currentSource: DescriptionSource;
  onSelect: (source: DescriptionSource, content: string) => void;
}) {
  if (!aiSuggestion?.contenuto && !textExtract) return null;
  return (
    <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 space-y-3">
      <h4 className="text-sm font-bold text-indigo-800 flex items-center gap-2">
        Sorgenti Contenuto
        <span className="text-[10px] font-normal text-indigo-500">Scegli la base, poi modifica liberamente</span>
      </h4>
      <div className="grid gap-3">
        {aiSuggestion?.contenuto && (
          <div className={`rounded-lg border-2 p-3 transition-colors ${currentSource === "AI_SUGGESTION" ? "border-purple-400 bg-purple-50" : "border-neutral-200 bg-white hover:border-purple-200"}`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-purple-600 text-sm">🤖</span>
                <span className="text-xs font-bold text-purple-700">Suggerimento AI</span>
                {currentSource === "AI_SUGGESTION" && <span className="text-[10px] bg-purple-200 text-purple-700 px-1.5 py-0.5 rounded-full font-semibold">IN USO</span>}
              </div>
              <button type="button" onClick={() => onSelect("AI_SUGGESTION", aiSuggestion.contenuto!)}
                className="text-[11px] font-semibold bg-purple-600 text-white px-3 py-1 rounded-lg hover:bg-purple-700 transition-colors">Usa questo</button>
            </div>
            <div className="text-xs text-neutral-600 max-h-32 overflow-y-auto leading-relaxed">
              {aiSuggestion.contenuto.length > 500 ? aiSuggestion.contenuto.slice(0, 500) + "…" : aiSuggestion.contenuto}
            </div>
          </div>
        )}
        {textExtract && (
          <div className={`rounded-lg border-2 p-3 transition-colors ${currentSource === "TEXT_EXTRACT" ? "border-amber-400 bg-amber-50" : "border-neutral-200 bg-white hover:border-amber-200"}`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="text-amber-600 text-sm">📰</span>
                <span className="text-xs font-bold text-amber-700">Estratto Articolo (~500 car.)</span>
                {currentSource === "TEXT_EXTRACT" && <span className="text-[10px] bg-amber-200 text-amber-700 px-1.5 py-0.5 rounded-full font-semibold">IN USO</span>}
                <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded-full font-semibold">⚠ Penalizza AI score</span>
              </div>
              <button type="button" onClick={() => onSelect("TEXT_EXTRACT", textExtract)}
                className="text-[11px] font-semibold bg-amber-600 text-white px-3 py-1 rounded-lg hover:bg-amber-700 transition-colors">Usa questo</button>
            </div>
            <div className="text-xs text-neutral-600 max-h-32 overflow-y-auto leading-relaxed">{textExtract}</div>
          </div>
        )}
        <div className={`rounded-lg border-2 p-3 transition-colors ${currentSource === "MANUAL" ? "border-blue-400 bg-blue-50" : "border-neutral-200 bg-white"}`}>
          <div className="flex items-center gap-2">
            <span className="text-blue-600 text-sm">✏️</span>
            <span className="text-xs font-bold text-blue-700">Contenuto Manuale</span>
            {currentSource === "MANUAL" && <span className="text-[10px] bg-blue-200 text-blue-700 px-1.5 py-0.5 rounded-full font-semibold">IN USO</span>}
          </div>
          <div className="text-[10px] text-neutral-400 mt-1">Il contenuto nell&apos;editor è stato scritto o modificato manualmente.</div>
        </div>
      </div>
    </div>
  );
}

/* ── Inline Feedback Panel ─────────────────────────────────────── */

function InlineFeedbackPanel({
  approfondimentoId, feedbackList, onFeedbackSubmitted,
}: {
  approfondimentoId: number;
  feedbackList: AiFeedbackDto[];
  onFeedbackSubmitted: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (rating === 0) return;
    setSubmitting(true);
    try {
      await api.aiFeedback.submit({ approfondimentoId, rating, notes: notes || undefined });
      setRating(0); setNotes(""); onFeedbackSubmitted();
    } catch { alert("Errore nell'invio del feedback"); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-4 space-y-3">
      <h4 className="text-sm font-bold text-amber-800 flex items-center gap-2">⭐ Feedback AI</h4>
      {feedbackList.length > 0 && (
        <div className="space-y-2 max-h-40 overflow-y-auto">
          {feedbackList.map((fb) => {
            const details = parseScoreDetails(fb.scoreDetails);
            return (
              <div key={fb.id} className="bg-white rounded-lg p-2 flex items-center gap-3 text-xs flex-wrap">
                <span className="text-amber-400">{"★".repeat(fb.rating)}{"☆".repeat(5 - fb.rating)}</span>
                {fb.scoringVersion && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                    fb.scoringVersion === "v2" ? "bg-indigo-100 text-indigo-700" : "bg-neutral-200 text-neutral-600"
                  }`}>{fb.scoringVersion}</span>
                )}
                {fb.requiresReview && (
                  <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-semibold border border-amber-200">
                    ⚠ Revisione
                  </span>
                )}
                {!fb.requiresReview && fb.autoScore != null && <span className="text-purple-600 font-semibold">Auto: {fb.autoScore.toFixed(1)}/10</span>}
                {!fb.requiresReview && fb.combinedScore != null && <span className="text-blue-600 font-semibold">Comb: {fb.combinedScore.toFixed(1)}/10</span>}
                {fb.notes && <span className="text-neutral-500 truncate flex-1">{fb.notes}</span>}
                <span className="text-neutral-400 shrink-0">
                  {fb.createdAt ? new Date(fb.createdAt).toLocaleDateString("it-IT", { day: "numeric", month: "short" }) : ""}
                </span>
                {fb.createdBy && <span className="text-[10px] text-neutral-400">da {fb.createdBy}</span>}
                <span className="flex gap-1">
                  {fb.hasAiOriginal && <span className="text-[10px] bg-purple-50 text-purple-600 px-1 py-0.5 rounded" title="Originale AI disponibile">🤖</span>}
                  {fb.hasPublishedVersion && <span className="text-[10px] bg-emerald-50 text-emerald-600 px-1 py-0.5 rounded" title="Versione pubblicata">✓</span>}
                </span>
                {details?.descriptionSource && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                    (details.descriptionSource === "AI_SUGGESTION" || details.descriptionSource === "AI") ? "bg-purple-100 text-purple-700" :
                    (details.descriptionSource === "TEXT_EXTRACT" || details.descriptionSource === "EXTRACT") ? "bg-amber-100 text-amber-700" : "bg-blue-100 text-blue-700"
                  }`}>{
                    (details.descriptionSource === "AI_SUGGESTION" || details.descriptionSource === "AI") ? "AI" :
                    (details.descriptionSource === "TEXT_EXTRACT" || details.descriptionSource === "EXTRACT") ? "Estratto" : details.descriptionSource
                  }</span>
                )}
              </div>
            );
          })}
        </div>
      )}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onMouseEnter={() => setHoverRating(n)} onMouseLeave={() => setHoverRating(0)} onClick={() => setRating(n)}
              className={`text-xl transition-colors ${n <= (hoverRating || rating) ? "text-amber-400" : "text-neutral-300"} hover:scale-110`}>★</button>
          ))}
        </div>
        <input type="text" placeholder="Note opzionali…" value={notes} onChange={(e) => setNotes(e.target.value)}
          className="flex-1 min-w-[150px] rounded-lg border border-neutral-200 px-3 py-1.5 text-xs focus:border-amber-400 focus:ring-1 focus:ring-amber-400 outline-none" />
        <button type="button" onClick={handleSubmit} disabled={rating === 0 || submitting}
          className="bg-amber-600 text-white px-4 py-1.5 rounded-lg text-xs font-semibold hover:bg-amber-700 disabled:opacity-40 transition-colors">
          {submitting ? "…" : "Invia Feedback"}
        </button>
      </div>
    </div>
  );
}

/* ── Hero image preference toggle ──────────────────────────────── */

function HeroImageToggle({
  approfondimentoId,
  isScreenshot,
}: {
  approfondimentoId: number;
  isScreenshot: boolean;
}) {
  const [pref, setPref] = useState<HeroImagePreference>("auto");

  useEffect(() => {
    setPref(getHeroImagePreference(approfondimentoId));
  }, [approfondimentoId]);

  const choose = (next: HeroImagePreference) => {
    setPref(next);
    setHeroImagePreference(approfondimentoId, next);
  };

  const effectiveShow = pref === "hide" ? false : true;

  return (
    <div className="mt-3 pt-3 border-t border-neutral-200">
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <div className="text-[11px] font-bold text-neutral-700">
            Usa nell&apos;hero carousel
          </div>
          <div className="text-[10px] text-neutral-500 leading-snug">
            {isScreenshot
              ? "Scegli se mostrare lo screenshot automatico nello slide del carosello; se disattivato, la slide userà il post-it giallo classico."
              : "Scegli se mostrare questa immagine nello slide del carosello o ricadere sul post-it giallo classico."}
          </div>
        </div>
        <span
          className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap ${
            effectiveShow
              ? "bg-emerald-100 text-emerald-700 border border-emerald-200"
              : "bg-neutral-200 text-neutral-600"
          }`}
        >
          {effectiveShow ? "✓ In uso" : "✕ Nascosta"}
        </span>
      </div>
      {/*
        Tabs Auto/Mostra/Nascondi: padding piu' generoso su mobile per
        toccare comodamente i bottoni (target ~44px). Su desktop torniamo
        alla densita' originale py-1.5. Cfr. AUDIT_MOBILE_ADMIN.md fix #8.
      */}
      <div className="inline-flex rounded-lg border border-neutral-300 overflow-hidden text-xs sm:text-[10px] font-semibold">
        {([
          { v: "auto", label: "Auto" },
          { v: "show", label: "Mostra" },
          { v: "hide", label: "Nascondi" },
        ] as { v: HeroImagePreference; label: string }[]).map((opt, i) => (
          <button
            key={opt.v}
            type="button"
            onClick={() => choose(opt.v)}
            className={`px-4 py-2.5 sm:px-3 sm:py-1.5 transition-colors ${i > 0 ? "border-l border-neutral-300" : ""} ${
              pref === opt.v
                ? "bg-[#1a3a5c] text-white"
                : "bg-white text-neutral-600 hover:bg-neutral-50"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <p className="mt-2 text-[9px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 leading-snug">
        ⓘ La preferenza è salvata localmente su questo browser: il backend non
        espone ancora un campo dedicato. Per renderla globale serve aggiungere
        su <code className="font-mono">ApprofondimentoDto</code> un campo tipo
        <code className="font-mono"> heroImagePreference</code> e replicarlo
        nel <code className="font-mono">CreateApprofondimentoRequest</code>.
      </p>
    </div>
  );
}

/* ── Media Attachments Panel ─────────────────────────────────────── */

/**
 * Pannello gestione media per l'approfondimento:
 *  - Immagine: mostra quella corrente (manuale o screenshot auto), con bottoni
 *    per (a) rigenerare lo screenshot dalla URL esterna, (b) caricare
 *    un'immagine custom che sovrascrive/sostituisce quella corrente,
 *    (c) rimuovere l'immagine manuale (il fallback torna allo screenshot).
 *  - PDF allegato: mostra il PDF corrente con link di download, e bottone
 *    per caricare/sostituire o rimuovere.
 *
 * Il componente uplaoda il file via `api.media.upload()` per ottenere un
 * mediaId, poi associa l'entity tramite gli endpoint dedicati dell'editor.
 * In caso di errore l'errore viene propagato al chiamante (il parent mostra
 * il banner rosso esistente).
 */
function MediaAttachmentsPanel({
  approfondimentoId,
  data,
  onUpdated,
  onError,
}: {
  approfondimentoId: number;
  data: ApprofondimentoDto;
  onUpdated: (updated: ApprofondimentoDto) => void;
  onError: (msg: string) => void;
}) {
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [busy, setBusy] = useState<"screenshot" | "contenuto" | "image-upload" | "image-clear" | "pdf-upload" | "pdf-clear" | "cleanup" | null>(null);
  const [cleanupResult, setCleanupResult] = useState<{ totalDeleted: number; freedMb: number } | null>(null);

  const runAsync = async (task: NonNullable<typeof busy>, fn: () => Promise<ApprofondimentoDto>) => {
    setBusy(task);
    try {
      const updated = await fn();
      onUpdated(updated);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Operazione fallita");
    } finally {
      setBusy(null);
    }
  };

  /**
   * Pulizia dei file di supporto (screenshot corrente + HTML prefetch
   * vecchi) per questo approfondimento. NON tocca l'immagine caricata
   * manualmente. Dopo la pulizia ricarichiamo i dati ricaricando lo
   * screenshot a null lato client (l'API non torna l'approfondimento
   * aggiornato — torna il summary di pulizia — ma sappiamo che lo
   * screenshot e' stato scollegato).
   */
  const handleCleanup = async () => {
    if (!confirm(
      "Pulire i file di supporto di questo approfondimento?\n\n" +
      "• Lo screenshot corrente verra' eliminato (Media + file PNG su disco).\n" +
      "• Tutti gli HTML prefetch vecchi sul volume verranno eliminati.\n" +
      "• L'immagine caricata manualmente NON verra' toccata.\n\n" +
      "Per ricreare lo screenshot, premi \"Genera screenshot\" subito dopo."
    )) return;

    setBusy("cleanup");
    setCleanupResult(null);
    try {
      const summary = await api.approfondimenti.cleanup(approfondimentoId);
      setCleanupResult({ totalDeleted: summary.totalDeleted, freedMb: summary.freedMb });
      // Aggiorniamo localmente: lo screenshot e' stato rimosso. Per il resto
      // (HTML invisibili) non c'e' nulla di visibile da invalidare.
      onUpdated({ ...data, screenshot: null });
    } catch (err) {
      onError(err instanceof Error ? err.message : "Pulizia fallita");
    } finally {
      setBusy(null);
    }
  };

  const handleRegenerateScreenshot = () => {
    if (!data.urlEsterna) {
      onError("Impossibile rigenerare lo screenshot: questo approfondimento non ha una URL esterna.");
      return;
    }
    if (!confirm("Rigenerare lo screenshot? L'operazione può richiedere 20-40 secondi la prima volta.")) return;
    runAsync("screenshot", () => api.approfondimenti.regenerateScreenshot(approfondimentoId));
  };

  const handleImageUpload = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      onError(`Il file "${file.name}" non è un'immagine (tipo: ${file.type || "sconosciuto"}).`);
      return;
    }
    await runAsync("image-upload", async () => {
      const media = await api.media.upload(file);
      return api.approfondimenti.setImmagine(approfondimentoId, media.id);
    });
  };

  const handleImageClear = () => {
    if (!confirm("Rimuovere l'immagine manuale? Se esiste uno screenshot verrà usato come fallback.")) return;
    runAsync("image-clear", () => api.approfondimenti.clearImmagine(approfondimentoId));
  };

  const handlePdfUpload = async (file: File) => {
    if (!/pdf$/i.test(file.type) && !/\.pdf$/i.test(file.name)) {
      onError(`Il file "${file.name}" non sembra un PDF (tipo: ${file.type || "sconosciuto"}).`);
      return;
    }
    await runAsync("pdf-upload", async () => {
      const media = await api.media.upload(file);
      return api.approfondimenti.setPdfAllegato(approfondimentoId, media.id);
    });
  };

  const handlePdfClear = () => {
    if (!confirm("Rimuovere il PDF allegato?")) return;
    runAsync("pdf-clear", () => api.approfondimenti.clearPdfAllegato(approfondimentoId));
  };

  const anyBusy = busy !== null;
  const hasUrl = !!(data.urlEsterna && data.urlEsterna.trim().length > 0);

  // Il backend espone tre campi media distinti:
  //   - immagine   : scelta manuale dell'editor (caricata via upload)
  //   - screenshot : cattura automatica dalla urlEsterna (ScreenshotService)
  //   - heroImage  : campo derivato che tiene conto della preferenza editoriale
  //                  (AUTO = immagine ?? screenshot, USE_SCREENSHOT, HIDE)
  // Per il riquadro "Immagine" qui preferiamo mostrare quella manuale se c'e',
  // altrimenti lo screenshot auto. Questo evita la regressione per cui
  // approfondimenti con solo screenshot apparivano "senza immagine".
  const displayedImage = data.immagine ?? data.screenshot ?? null;
  const displayedIsScreenshot = !data.immagine && !!data.screenshot;

  return (
    <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4 space-y-3">
      <h4 className="text-sm font-bold text-neutral-700 flex items-center gap-2">
        Media Allegati
      </h4>
      <div className="grid sm:grid-cols-2 gap-3">
        {/* ── Immagine ───────────────────────────────────────────── */}
        <div className={`bg-white rounded-lg border p-3 flex flex-col ${displayedImage ? "border-neutral-200" : "border-dashed border-neutral-300"}`}>
          <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
            <div className="text-[10px] uppercase font-semibold text-neutral-500">Immagine</div>
            {displayedImage ? (
              (displayedIsScreenshot || isScreenshotMedia(displayedImage)) ? (
                <span
                  className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200"
                  title="Questa immagine è stata catturata automaticamente dal backend (servizio screenshot)"
                >
                  Screenshot auto
                </span>
              ) : (
                <span
                  className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200"
                  title="Immagine caricata manualmente dall'editor"
                >
                  ✓ Custom
                </span>
              )
            ) : (
              <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-600">
                Nessuna
              </span>
            )}
          </div>

          {displayedImage ? (
            <>
              <img
                src={resolveMediaUrl(displayedImage) ?? displayedImage.url ?? ""}
                alt={displayedImage.altText || displayedImage.filename}
                // object-top: lo screenshot automatico e' una cattura del
                // viewport mobile della pagina sorgente (step C12). La
                // "parte alta" — titolo, meta, hero — e' in cima all'immagine;
                // con object-cover centrato verrebbe croppata via. Per le
                // immagini editoriali caricate manualmente object-top mantiene
                // comunque una crop-policy sensata (molte foto hanno il
                // soggetto nella meta' alta).
                className="w-full h-32 object-cover object-top rounded-lg mb-2"
              />
              <div className="text-[10px] text-neutral-400 truncate">{displayedImage.filename}</div>
              {displayedImage.width && displayedImage.height && (
                <div className="text-[10px] text-neutral-400">{displayedImage.width}×{displayedImage.height}px</div>
              )}
              {/* Quando mostriamo lo screenshot auto (manca l'immagine manuale)
                  lo comunichiamo esplicitamente: l'editor sa che caricando
                  un'immagine custom andrà a *sovrascrivere* lo screenshot come
                  hero, non ad affiancarsi. */}
              {displayedIsScreenshot && (
                <p className="mt-2 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded px-2 py-1 leading-snug">
                  Nessuna immagine manuale: viene usato lo screenshot automatico.
                  Caricando un&apos;immagine custom la sostituirai come hero.
                </p>
              )}
            </>
          ) : (
            <div className="flex-1 min-h-[8rem] bg-neutral-50 rounded-lg border border-dashed border-neutral-200 flex flex-col items-center justify-center text-center p-4">
              <div className="text-3xl opacity-40 mb-1">🖼</div>
              <p className="text-[11px] text-neutral-500 leading-snug max-w-[220px]">
                Nessuna immagine associata. Rigenera lo screenshot dalla URL esterna oppure carica un&apos;immagine custom.
              </p>
            </div>
          )}

          {/* Azioni immagine */}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRegenerateScreenshot}
              disabled={anyBusy || !hasUrl}
              title={hasUrl
                ? "Ri-cattura uno screenshot dalla URL esterna tramite il servizio backend"
                : "Imposta una URL esterna per rigenerare lo screenshot"}
              className="text-[11px] font-semibold bg-amber-600 text-white px-3 py-1.5 rounded-lg hover:bg-amber-700 disabled:opacity-40 transition-colors"
            >
              {/* Su mobile la label "screenshot" e' implicita dal contesto
                  (siamo nella sezione Immagine), quindi la nascondiamo per
                  liberare spazio. Da sm in su la teniamo per chiarezza. */}
              {busy === "screenshot" ? (
                "Generazione…"
              ) : data.screenshot ? (
                <>Rigenera<span className="hidden sm:inline"> screenshot</span></>
              ) : (
                <>Genera<span className="hidden sm:inline"> screenshot</span></>
              )}
            </button>
            {/* Pulizia file di supporto: cancella lo screenshot corrente
                (Media + PNG su disco) e gli HTML prefetch vecchi sul volume.
                Utile dopo errori in pipeline o quando l'editor vuole ripartire
                pulito. NON tocca l'immagine manuale. */}
            {(data.screenshot || hasUrl) && (
              <button
                type="button"
                onClick={handleCleanup}
                disabled={anyBusy}
                title="Cancella screenshot corrente + HTML prefetch vecchi (non tocca l'immagine manuale)"
                className="text-[11px] font-semibold bg-neutral-100 text-neutral-700 border border-neutral-300 px-3 py-1.5 rounded-lg hover:bg-neutral-200 disabled:opacity-40 transition-colors"
              >
                {busy === "cleanup" ? (
                  "Pulizia…"
                ) : (
                  <>Pulisci<span className="hidden sm:inline"> screenshot+HTML</span></>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              disabled={anyBusy}
              title="Carica un'immagine custom che sostituisce lo screenshot come hero dell'approfondimento"
              className="text-[11px] font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-40 transition-colors"
            >
              {busy === "image-upload" ? "Caricamento…" : data.immagine ? "⤒ Sostituisci immagine" : "⤒ Carica immagine"}
            </button>
            {/* Il bottone "Rimuovi" agisce solo sull'immagine manuale: lo
                screenshot auto NON viene mai cancellato dall'UI (resta come
                fallback AUTO). Per oscurarlo serve la preferenza "Nascondi"
                nel toggle hero qui sotto. */}
            {data.immagine && (
              <button
                type="button"
                onClick={handleImageClear}
                disabled={anyBusy}
                title="Rimuove solo l'immagine caricata manualmente. Lo screenshot automatico resta disponibile come fallback."
                className="text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 disabled:opacity-40 transition-colors"
              >
                {busy === "image-clear" ? "⏳…" : "✕ Rimuovi custom"}
              </button>
            )}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImageUpload(f);
                // Reset così un successivo upload dello stesso file ri-triggera onChange
                e.target.value = "";
              }}
            />
          </div>

          {/* Conferma post-cleanup: spariamo un mini-feedback inline cosi'
              l'editor sa che la pulizia e' andata a buon fine senza dover
              aprire la console. Si auto-resetta al prossimo cleanup. */}
          {cleanupResult && (
            <p className="mt-2 text-[10px] text-emerald-700 bg-emerald-50 border border-emerald-200 rounded px-2 py-1 leading-snug">
              ✓ Pulizia completata: {cleanupResult.totalDeleted} file rimosso{cleanupResult.totalDeleted === 1 ? "" : "i"}
              {cleanupResult.freedMb > 0 ? ` (${cleanupResult.freedMb.toFixed(2)} MB liberati)` : ""}.
            </p>
          )}

          {displayedImage && (
            <HeroImageToggle
              approfondimentoId={approfondimentoId}
              isScreenshot={displayedIsScreenshot || isScreenshotMedia(displayedImage)}
            />
          )}
        </div>

        {/* ── PDF allegato ───────────────────────────────────────── */}
        <div className={`bg-white rounded-lg border p-3 flex flex-col ${data.pdfAllegato ? "border-neutral-200" : "border-dashed border-neutral-300"}`}>
          <div className="flex items-center justify-between mb-2 gap-2 flex-wrap">
            <div className="text-[10px] uppercase font-semibold text-neutral-500">PDF Allegato</div>
            {!data.pdfAllegato && (
              <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-200 text-neutral-600">
                Nessuno
              </span>
            )}
          </div>

          {data.pdfAllegato ? (
            <div className="flex-1 flex flex-col">
              <a
                href={resolveMediaUrl(data.pdfAllegato) ?? data.pdfAllegato.url ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-[#4a90c4] hover:underline font-medium flex items-center gap-1 break-all"
              >
                {data.pdfAllegato.filename}
              </a>
              <div className="text-[10px] text-neutral-400 mt-1">
                {(data.pdfAllegato.byteSize / 1024).toFixed(0)} KB
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-[6rem] bg-neutral-50 rounded-lg border border-dashed border-neutral-200 flex items-center justify-center text-center p-4">
              <p className="text-[11px] text-neutral-500 leading-snug max-w-[220px]">
                Nessun PDF allegato. Carica il PDF originale dell&apos;articolo.
              </p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => pdfInputRef.current?.click()}
              disabled={anyBusy}
              className="text-[11px] font-semibold bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-40 transition-colors"
            >
              {busy === "pdf-upload" ? "Caricamento…" : data.pdfAllegato ? "⤒ Sostituisci PDF" : "⤒ Carica PDF"}
            </button>
            {data.pdfAllegato && (
              <button
                type="button"
                onClick={handlePdfClear}
                disabled={anyBusy}
                className="text-[11px] font-semibold bg-red-50 text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-100 disabled:opacity-40 transition-colors"
              >
                {busy === "pdf-clear" ? "⏳…" : "✕ Rimuovi"}
              </button>
            )}
            <input
              ref={pdfInputRef}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handlePdfUpload(f);
                e.target.value = "";
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Due testi uguali a meno di spazi e maiuscole: serve a capire se un suggerimento è già applicato. */
function stessoTesto(a: string | null | undefined, b: string | null | undefined): boolean {
  const pulito = (t: string | null | undefined) => (t ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  return pulito(a) === pulito(b);
}

/**
 * Data proposta dall'IA nel formato dei campi data (AAAA-MM-GG). L'IA la scrive in molti modi
 * ("2026-12-28T10:00:00", "28/12/2026", "28 dicembre 2026"): se non si riesce a leggerla,
 * stringa vuota, e il suggerimento non viene mostrato.
 */
function dataDaIa(grezza: string | null | undefined): string {
  const t = (grezza ?? "").trim();
  if (!t) return "";
  const iso = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const ita = t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})/);
  if (ita) return `${ita[3]}-${ita[2].padStart(2, "0")}-${ita[1].padStart(2, "0")}`;
  const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"];
  const parole = t.toLowerCase().match(/(\d{1,2})\s+([a-zà-ú]+)\s+(\d{4})/);
  if (parole) {
    const mese = MESI.findIndex((m) => m.startsWith(parole[2].slice(0, 3)));
    if (mese >= 0) return `${parole[3]}-${String(mese + 1).padStart(2, "0")}-${parole[1].padStart(2, "0")}`;
  }
  return "";
}

/* ══════════════════════════════════════════════════════════════════
   Main Editor
   ══════════════════════════════════════════════════════════════════ */export function ApprofondimentoEditor({ approfondimentoId }: { approfondimentoId?: number }) {
  const router = useRouter();
  const sito = useSitoAdmin();
  // "Mattia" da "Mattia Marziani": serve all'etichetta del commento.
  const nomeProprioSito = (sito.nome || "").trim().split(/\s+/)[0] || "chi pubblica";
  const [form, setForm] = useState<ApprofondimentoForm>(EMPTY);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [catsLoading, setCatsLoading] = useState(true);
  /** Vero solo se l'elenco non è arrivato: un elenco vuoto non è un errore. */
  const [catsErrore, setCatsErrore] = useState(false);
  const [nuovaCategoria, setNuovaCategoria] = useState("");
  const [creoCategoria, setCreoCategoria] = useState(false);
  const [erroreCategoria, setErroreCategoria] = useState<string | null>(null);

  /** Crea una categoria senza lasciare la scheda e la seleziona subito. */
  const aggiungiCategoria = async () => {
    const nome = nuovaCategoria.trim().replace(/\s+/g, " ");
    if (!nome) return;
    const esistente = categories.find((c) => c.name.toLowerCase() === nome.toLowerCase());
    if (esistente) {
      setForm((prev) => (prev.categoryIds.includes(esistente.id) ? prev : { ...prev, categoryIds: [...prev.categoryIds, esistente.id] }));
      setNuovaCategoria("");
      return;
    }
    setCreoCategoria(true);
    setErroreCategoria(null);
    try {
      const creata = await api.categories.create({ name: nome });
      setCategories((prima) => [...prima, creata]);
      setForm((prev) => ({ ...prev, categoryIds: [...prev.categoryIds, creata.id] }));
      setNuovaCategoria("");
    } catch (err) {
      setErroreCategoria(err instanceof Error ? err.message : "Categoria non creata");
    } finally {
      setCreoCategoria(false);
    }
  };
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(!!approfondimentoId);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [contentTab, setContentTab] = useState<"edit" | "preview">("edit");
  const [statusChanging, setStatusChanging] = useState(false);
  const [certifyOpen, setCertifyOpen] = useState(false);
  const [regeneratingContenuto, setRegeneratingContenuto] = useState(false);

  // AI data
  const [originalData, setOriginalData] = useState<ApprofondimentoDto | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState<AiSuggestion | null>(null);
  const dataIa = dataDaIa(aiSuggestion?.data);
  const [feedbackList, setFeedbackList] = useState<AiFeedbackDto[]>([]);

  useEffect(() => {
    fetch("/cms-api/categories")
      .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
      .then((cats: CategoryDto[]) => setCategories(cats))
      .catch((err) => { setCatsErrore(true); console.error("[ApprofondimentoEditor] categorie non caricate:", err); })
      .finally(() => setCatsLoading(false));
  }, []);

  useEffect(() => {
    if (!approfondimentoId) return;
    api.approfondimenti.adminById(approfondimentoId)
      .then((a: ApprofondimentoDto) => {
        setOriginalData(a);
        const parsed = parseAiSuggestion(a.aiSuggestionJson);
        setAiSuggestion(parsed);

        const mapSource = (s: string | null): DescriptionSource => {
          // Legacy
          if (s === "AI_SUGGESTION" || s === "AI") return "AI_SUGGESTION";
          if (s === "TEXT_EXTRACT" || s === "EXTRACT") return "TEXT_EXTRACT";
          // Post-C1: tutti gli "AI_*" si collassano sulla scelta utente
          // "AI_SUGGESTION" — è la radio visibile. Il valore originale viene
          // comunque preservato in originalData.descriptionSource per il
          // banner e i badge.
          if (s && s.startsWith("AI_")) return "AI_SUGGESTION";
          return "MANUAL";
        };

        setForm({
          titolo: a.titolo ?? "", slug: a.slug ?? "",
          data: a.data ? a.data.slice(0, 10) : "",
          contenuto: a.contenuto ?? "", fonte: a.fonte ?? "",
          urlEsterna: a.urlEsterna ?? "",
          autori: (a.autori ?? []).join(", "),
          categoryIds: (a.categories ?? []).map((c: CategoryDto) => c.id),
          status: a.status ?? "DRAFT",
          descriptionSource: mapSource(a.descriptionSource),
          detailImageMode: (a.detailImageMode ?? "HIDDEN") as "HIDDEN" | "FULL" | "CENTERED",
        });

        // Load feedback
        api.aiFeedback.byApprofondimento(a.id).then(setFeedbackList).catch(() => {});
      })
      .catch(() => setError("Errore nel caricamento"))
      .finally(() => setLoading(false));
  }, [approfondimentoId]);

  const loadFeedback = useCallback(() => {
    if (!originalData) return;
    api.aiFeedback.byApprofondimento(originalData.id).then(setFeedbackList).catch(() => {});
  }, [originalData]);

  const update = useCallback(
    <K extends keyof ApprofondimentoForm>(key: K, value: ApprofondimentoForm[K]) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    [],
  );

  /** Campi compilati con "Usa" e non ancora salvati: lo si ricorda a chi lavora. */
  const [usati, setUsati] = useState<string[]>([]);
  const usa = (campo: "titolo" | "data" | "autori" | "fonte", valore: string) => {
    update(campo, valore);
    setUsati((prima) => (prima.includes(campo) ? prima : [...prima, campo]));
  };

  const toggleCategory = useCallback((id: number) => {
    setForm((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(id)
        ? prev.categoryIds.filter((c) => c !== id)
        : [...prev.categoryIds, id],
    }));
  }, []);

  const handleContentSourceSelect = useCallback((source: DescriptionSource, content: string) => {
    setForm((prev) => ({ ...prev, contenuto: content, descriptionSource: source }));
  }, []);

  /**
   * Rigenera il solo {@code contenuto} (≤ 600 char con citazione verbatim)
   * riutilizzando la pipeline AI C1-C8 dal backend. Il backend NON tocca
   * titolo/autori/data/categoria: quelli restano come l'editore li ha
   * lasciati. A ritorno aggiorniamo form.contenuto + originalData così il
   * banner "Sorgente" e il badge confidence si aggiornano immediatamente.
   *
   * Operazione lenta (10-30s tipici): chiediamo conferma esplicita per
   * evitare click accidentali su approfondimenti pubblicati.
   */
  const handleRegenerateContenuto = async () => {
    if (!originalData?.id) return;
    if (!originalData.urlEsterna || originalData.urlEsterna.trim().length === 0) {
      setError("Impossibile rigenerare il contenuto: questo approfondimento non ha una URL esterna.");
      return;
    }
    const confirmMsg = !sito.storico
      ? `L'IA riscrive il testo partendo dall'articolo e lo mette al posto di quello che c'è ora nel riquadro${form.status === "PUBLISHED" ? ": la news è pubblicata, il nuovo testo si vedrà subito sul sito" : ""}. Può volerci fino a un minuto. Procedo?`
      : form.status === "PUBLISHED"
      ? "Rigenerare il contenuto AI? L'approfondimento è PUBBLICATO: la modifica sarà visibile agli utenti. L'operazione può impiegare 10-30 secondi."
      : "Rigenerare il contenuto AI? L'operazione può impiegare 10-30 secondi. Titolo, autori, data e categoria NON verranno toccati.";
    if (!confirm(confirmMsg)) return;

    setRegeneratingContenuto(true); setError(null); setSuccess(null);
    try {
      const updated = await api.approfondimenti.regenerateContenuto(originalData.id);
      setOriginalData(updated);
      setForm((prev) => ({
        ...prev,
        contenuto: updated.contenuto ?? prev.contenuto,
        descriptionSource:
          updated.descriptionSource && updated.descriptionSource.startsWith("AI_")
            ? "AI_SUGGESTION"
            : prev.descriptionSource,
      }));
      // Ricarica la proposta AI e i feedback: la nuova chiamata ha
      // sovrascritto aiSuggestionJson sul backend, quindi il pannello
      // "Sorgenti contenuto" e gli score devono rispecchiare la nuova versione.
      setAiSuggestion(parseAiSuggestion(updated.aiSuggestionJson));
      setSuccess("Contenuto rigenerato.");
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rigenerazione contenuto fallita");
    } finally {
      setRegeneratingContenuto(false);
    }
  };

  const handleStatusChange = async (newStatus: ApprofondimentoStatus) => {
    if (!originalData?.id) return;
    setStatusChanging(true); setError(null);
    try {
      await api.approfondimenti.changeStatusById(originalData.id, newStatus);
      setForm((prev) => ({ ...prev, status: newStatus }));
      setSuccess(`Stato aggiornato a "${STATUS_BADGE[newStatus]?.label ?? newStatus}"`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) { setError(err instanceof Error ? err.message : "Errore nel cambio stato"); }
    finally { setStatusChanging(false); }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null); setSuccess(null); setSaving(true);
    try {
      const payload: ApprofondimentoInput = {
        titolo: form.titolo, slug: form.slug || undefined, data: form.data,
        contenuto: form.contenuto || undefined, fonte: form.fonte || undefined,
        urlEsterna: form.urlEsterna || undefined,
        autori: form.autori.split(",").map((s) => s.trim()).filter(Boolean),
        categoryIds: form.categoryIds, descriptionSource: form.descriptionSource,
        detailImageMode: form.detailImageMode,
      };
      if (originalData?.id) {
        await api.approfondimenti.updateById(originalData.id, payload);
        setUsati([]);
        setSuccess("Approfondimento aggiornato!"); setTimeout(() => setSuccess(null), 3000);
      } else {
        await api.approfondimenti.create(payload);
        router.push("/admin/approfondimenti"); router.refresh();
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Errore nel salvataggio"); }
    finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!originalData?.id) return;
    if (!confirm("Sei sicuro di voler eliminare questo approfondimento?")) return;
    setDeleting(true); setError(null);
    try {
      await api.approfondimenti.deleteById(originalData!.id);
      router.push("/admin/approfondimenti"); router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Errore nell'eliminazione"); }
    finally { setDeleting(false); }
  };

  if (loading) return <div className="text-center py-12 text-neutral-400">Caricamento…</div>;

  const currentBadge = STATUS_BADGE[form.status] ?? STATUS_BADGE.DRAFT;
  const hasAiData = !!(aiSuggestion || originalData?.textExtract);

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {/* Status bar
          Mobile-first refactor (cfr. AUDIT_MOBILE_ADMIN.md fix #5):
          - Su mobile lo status bar diventa una colonna (badge sopra, azioni
            sotto) cosi' i bottoni "Approva", "Rifiuta", "Certifica correzione"
            non vengono spinti fuori viewport.
          - Su sm+ mantiene il layout originale flex-row con justify-between.
          - I gruppi interni hanno gia' flex-wrap, quindi su un mobile molto
            stretto i singoli bottoni vanno a capo senza overflow orizzontale.
       */}
      {approfondimentoId && (
        <div className={`flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 rounded-xl border px-4 sm:px-5 py-3 ${currentBadge.bg}`}>
          <div className="flex items-center gap-3 flex-wrap">
            <span className={`text-sm font-semibold ${currentBadge.text}`}>Stato: {currentBadge.label}</span>
            {hasAiData && (
              <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded-full font-semibold">{sito.storico ? "Proposta AI" : "Con proposte dell'IA"}</span>
            )}
            {/* Motore, sorgente e punteggio servono a chi mette a punto l'IA: sugli altri siti non compaiono. */}
            {sito.storico && <AiProviderBadge provider={originalData?.aiProvider} />}
            {sito.storico && originalData?.descriptionSource && originalData.descriptionSource !== "MANUAL" && (() => {
              const bp = descriptionSourceBadgeProps(originalData.descriptionSource);
              if (!bp) {
                return (
                  <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-neutral-100 text-neutral-500">
                    Sorgente: {originalData.descriptionSource}
                  </span>
                );
              }
              return (
                <span
                  title={bp.meta.hint}
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${bp.classes.bg} ${bp.classes.text}`}
                >
                  {bp.meta.icon} {bp.meta.label}
                </span>
              );
            })()}
            {sito.storico && typeof originalData?.extractionConfidenceScore === "number" && (() => {
              const tier = originalData.extractionConfidenceTier;
              const color =
                tier === "HIGH"   ? "bg-emerald-50 text-emerald-700" :
                tier === "MEDIUM" ? "bg-amber-50 text-amber-700" :
                                    "bg-red-50 text-red-700";
              return (
                <span
                  title={`Confidence estrazione: ${originalData.extractionConfidenceScore}/100 (${tier})`}
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${color}`}
                >
                  {originalData.extractionConfidenceScore}
                </span>
              );
            })()}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Certifica correzione: disponibile solo se c'e' una proposta AI originale
                con cui confrontare i valori correnti. Senza aiSuggestion la memoria
                non avrebbe un "prima" da registrare come esempio. */}
            {aiSuggestion && (
              <button
                type="button"
                onClick={() => setCertifyOpen(true)}
                disabled={statusChanging}
                title="Salva le modifiche correnti come esempio di training per l'AI"
                className="bg-purple-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-purple-700 disabled:opacity-50 transition-colors"
              >
                {sito.storico ? "Certifica correzione" : "Insegna all'IA questa correzione"}
              </button>
            )}
            {form.status === "PROPOSED" && (
              <>
                <button type="button" onClick={() => handleStatusChange("PUBLISHED")} disabled={statusChanging}
                  className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors">✓ Approva e Pubblica</button>
                <button type="button" onClick={() => handleStatusChange("REJECTED")} disabled={statusChanging}
                  className="bg-red-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors">✕ Rifiuta</button>
              </>
            )}
            {form.status === "REJECTED" && (
              <button type="button" onClick={() => handleStatusChange("PUBLISHED")} disabled={statusChanging}
                className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors">Ripubblica</button>
            )}
            {form.status === "PUBLISHED" && (
              <button type="button" onClick={() => handleStatusChange("DRAFT")} disabled={statusChanging}
                className="bg-neutral-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-neutral-700 disabled:opacity-50 transition-colors">Riporta a Bozza</button>
            )}
            {form.status === "DRAFT" && (
              <button type="button" onClick={() => handleStatusChange("PUBLISHED")} disabled={statusChanging}
                className="bg-emerald-600 text-white px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors">Pubblica</button>
            )}
          </div>
        </div>
      )}

      {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm whitespace-pre-wrap">{error}</div>}
      {success && <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm">{success}</div>}

      {/* ══════════════════════════════════════════════════════════
          SEZIONE 1: METADATI + CONTENUTO
          Posizionata in cima alla pagina per consentire all'editor di
          accedere subito ai campi essenziali (titolo, data, autori,
          fonte, URL, categorie, corpo dell'articolo) senza dover
          scorrere prima i pannelli ausiliari (AI, media, feedback).
          ══════════════════════════════════════════════════════════ */}

      {/* ── 1) Titolo (subito sotto la status bar) ─────────────────
          AI titolo banner immediatamente sopra come suggerimento contestuale,
          poi la textarea auto-espandibile in modo che TUTTO il titolo sia
          sempre leggibile senza scrollbar interna. */}
      {(regeneratingContenuto || saving || statusChanging) && (
        <p className="sticky top-2 z-10 flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800" role="status">
          <span className="inline-block h-4 w-4 rounded-full border-2 border-amber-600 border-t-transparent animate-spin" aria-hidden="true" />
          {regeneratingContenuto ? "L'IA sta scrivendo la nuova proposta: può volerci fino a un minuto…" : saving ? "Salvo le modifiche…" : "Cambio lo stato…"}
        </p>
      )}
      {usati.length > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800" role="status">
          Suggerimento applicato a: {usati.join(", ")}. Diventa definitivo solo quando salvi, con il pulsante in fondo alla scheda.
        </p>
      )}
      {aiSuggestion?.titolo && (
        <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 flex items-center justify-between gap-3">
          <div className="text-xs min-w-0"><span className="font-semibold text-purple-700">Titolo AI:</span> <span className="text-purple-600 break-words">{aiSuggestion.titolo}</span></div>
          {stessoTesto(aiSuggestion.titolo, form.titolo) ? <span className="shrink-0 text-[11px] font-semibold text-neutral-600">già in uso</span> : <button type="button" onClick={() => usa("titolo", aiSuggestion.titolo!.trim())} className="shrink-0 text-[11px] bg-purple-600 text-white px-2.5 py-1 rounded font-semibold hover:bg-purple-700">Usa</button>}
        </div>
      )}
      <div>
        <label className="block text-base sm:text-sm font-semibold text-neutral-700 mb-1.5">Titolo *</label>
        <AutoGrowTextarea
          required
          value={form.titolo}
          onChange={(e) => update("titolo", e.target.value)}
          minRows={2}
          className="w-full rounded-lg border border-neutral-300 px-4 py-3 text-base sm:text-sm leading-snug break-words focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
        />
      </div>

      {/* ── 2) Contenuto ──────────────────────────────────────── */}
      <div>
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <label className="text-sm font-semibold text-neutral-700">
            {sito.storico ? "Contenuto" : `Il commento di ${nomeProprioSito}`}
          </label>
          {sito.storico && form.descriptionSource !== "MANUAL" && (
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
              form.descriptionSource === "AI_SUGGESTION" ? "bg-purple-100 text-purple-700" : "bg-amber-100 text-amber-700"
            }`}>Sorgente: {form.descriptionSource === "AI_SUGGESTION" ? "AI" : "Estratto"}</span>
          )}
          {/* Pulsante rigenera contenuto (C9): rifa la pipeline AI sul solo
              campo contenuto. Visibile solo su approfondimenti esistenti con
              URL esterna — senza URL non c'è nulla da rigenerare. */}
          {approfondimentoId && originalData?.urlEsterna && (
            <button
              type="button"
              onClick={handleRegenerateContenuto}
              disabled={regeneratingContenuto || saving || statusChanging}
              title="Rigenera il contenuto (≤ 600 char con citazione verbatim verificata) dalla URL esterna. Non tocca titolo/autori/data."
              className="text-[11px] bg-purple-600 text-white px-2.5 py-1 rounded-md font-semibold hover:bg-purple-700 disabled:opacity-50 transition-colors"
            >
              {regeneratingContenuto ? "L'IA sta scrivendo…" : sito.storico ? "Rigenera contenuto" : "Nuova proposta dell'IA"}
            </button>
          )}
          <div className="flex bg-neutral-100 rounded-lg p-0.5 ml-auto">
            <button type="button" onClick={() => setContentTab("edit")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                contentTab === "edit" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>✏️ Editor</button>
            <button type="button" onClick={() => setContentTab("preview")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                contentTab === "preview" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>Anteprima</button>
          </div>
        </div>
        {contentTab === "edit" ? (
          <TipTapEditor content={form.contenuto} onChange={(html) => update("contenuto", html)} placeholder={sito.storico ? "Scrivi il contenuto…" : "Scrivi il commento: compare sul sito sotto il titolo della notizia. Puoi lasciarlo vuoto."} />
        ) : (
          <div className="border border-neutral-200 rounded-lg bg-white p-6 min-h-[300px]">
            {form.contenuto ? (
              <div className="prose prose-neutral max-w-none prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4] [&_em]:bg-[#4a90c4]/10 [&_em]:text-[#1a3a5c] [&_em]:px-1 [&_em]:rounded-sm [&_em]:decoration-transparent"
                dangerouslySetInnerHTML={{ __html: makeImagesResponsive(form.contenuto) }} />
            ) : (
              <p className="text-neutral-400 text-center py-8">Nessun contenuto da visualizzare</p>
            )}
          </div>
        )}
      </div>

      {/* ── 3) Data, Autori, Fonte (con eventuali AI banner sopra) ── */}
      {(dataIa && dataIa !== form.data.slice(0, 10)) ||
       (aiSuggestion?.autori && aiSuggestion.autori.length > 0) ||
       aiSuggestion?.fonte ? (
        <div className="space-y-2">
          {dataIa && dataIa !== form.data.slice(0, 10) && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 flex items-center justify-between gap-3">
              <div className="text-xs min-w-0"><span className="font-semibold text-purple-700">Data AI:</span> <span className="text-purple-600">{new Date(`${dataIa}T12:00:00`).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })}</span></div>
              <button type="button" onClick={() => usa("data", dataIa)} className="shrink-0 text-[11px] bg-purple-600 text-white px-2.5 py-1 rounded font-semibold hover:bg-purple-700">Usa</button>
            </div>
          )}
          {aiSuggestion?.autori && aiSuggestion.autori.length > 0 && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 flex items-center justify-between gap-3">
              <div className="text-xs min-w-0"><span className="font-semibold text-purple-700">Autori AI:</span> <span className="text-purple-600 break-words">{aiSuggestion.autori.join(", ")}</span></div>
              {stessoTesto(aiSuggestion.autori.join(", "), form.autori) ? <span className="shrink-0 text-[11px] font-semibold text-neutral-600">già in uso</span> : <button type="button" onClick={() => usa("autori", aiSuggestion.autori!.join(", "))} className="shrink-0 text-[11px] bg-purple-600 text-white px-2.5 py-1 rounded font-semibold hover:bg-purple-700">Usa</button>}
            </div>
          )}
          {aiSuggestion?.fonte && (
            <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 flex items-center justify-between gap-3">
              <div className="text-xs min-w-0"><span className="font-semibold text-purple-700">Fonte AI:</span> <span className="text-purple-600 break-words">{aiSuggestion.fonte}</span></div>
              {stessoTesto(aiSuggestion.fonte, form.fonte) ? <span className="shrink-0 text-[11px] font-semibold text-neutral-600">già in uso</span> : <button type="button" onClick={() => usa("fonte", aiSuggestion.fonte!.trim())} className="shrink-0 text-[11px] bg-purple-600 text-white px-2.5 py-1 rounded font-semibold hover:bg-purple-700">Usa</button>}
            </div>
          )}
        </div>
      ) : null}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="block text-base sm:text-sm font-semibold text-neutral-700 mb-1.5">Data *</label>
          <input type="date" required value={form.data} onChange={(e) => update("data", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-3 text-base sm:text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none" />
        </div>
        <div>
          <label className="block text-base sm:text-sm font-semibold text-neutral-700 mb-1.5">Autori <span className="text-xs font-normal text-neutral-400">(separati da virgola)</span></label>
          <AutoGrowTextarea
            value={form.autori}
            onChange={(e) => update("autori", e.target.value.replace(/\n/g, " "))}
            minRows={2}
            className="w-full rounded-lg border border-neutral-300 px-4 py-3 text-base sm:text-sm leading-snug break-words focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder="Mario Rossi, Anna Bianchi"
          />
        </div>
        <div>
          <label className="block text-base sm:text-sm font-semibold text-neutral-700 mb-1.5">Fonte</label>
          <input type="text" value={form.fonte} onChange={(e) => update("fonte", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-3 text-base sm:text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder="ilsussidiario.net" />
        </div>
      </div>

      {/* ── 4) URL esterna (cliccabile in nuova scheda) ─────────────
          Bottone "Apri" accanto al label apre l'URL corrente in un altro
          tab. La textarea resta editabile e auto-grow per mostrare l'intero
          indirizzo senza scroll orizzontale. */}
      <div>
        <div className="flex items-center justify-between gap-3 mb-1.5 flex-wrap">
          <label className="block text-base sm:text-sm font-semibold text-neutral-700">URL esterna</label>
          {resolveExternalUrl(form.urlEsterna) && (
            <a
              href={resolveExternalUrl(form.urlEsterna)!}
              target="_blank"
              rel="noopener noreferrer"
              title={isMediaPlaceholderUrl(form.urlEsterna) ? "Apri il file caricato" : "Apri l'URL in una nuova scheda"}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4a90c4] hover:text-[#1a3a5c] hover:underline"
            >
              ↗ {isMediaPlaceholderUrl(form.urlEsterna) ? "Apri il file" : "Apri in nuova scheda"}
            </a>
          )}
        </div>
        <AutoGrowTextarea
          value={form.urlEsterna}
          onChange={(e) => update("urlEsterna", e.target.value.replace(/\s/g, ""))}
          minRows={2}
          inputMode="url"
          className="w-full rounded-lg border border-neutral-300 px-4 py-3 text-base sm:text-sm leading-snug break-all font-mono focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          placeholder="https://…"
        />
      </div>

      {/* ── 5) Categorie (subito sotto URL esterna, da sole) ──────── */}
      <div>
        <label className="block text-base sm:text-sm font-semibold text-neutral-700 mb-2">Categorie</label>
        {catsLoading ? (
          <p className="text-xs text-neutral-400">Caricamento categorie…</p>
        ) : catsErrore ? (
          <p className="text-xs text-amber-600">Elenco delle categorie non disponibile in questo momento: ricarica la pagina.</p>
        ) : categories.length === 0 ? (
          <p className="text-xs text-neutral-500">Non ci sono ancora categorie: scrivi la prima qui sotto.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const selected = form.categoryIds.includes(cat.id);
              return (
                <button key={cat.id} type="button" onClick={() => toggleCategory(cat.id)}
                  className={`px-4 py-2 sm:px-3 sm:py-1.5 rounded-full text-sm sm:text-xs font-medium border transition-colors ${
                    selected ? "bg-emerald-100 border-emerald-400 text-emerald-800" : "bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100"
                  }`}>
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
        {!catsLoading && !catsErrore && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={nuovaCategoria}
              onChange={(e) => setNuovaCategoria(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void aggiungiCategoria(); } }}
              placeholder="Nuova categoria…"
              aria-label="Nuova categoria"
              maxLength={60}
              className="w-56 rounded-full border border-dashed border-neutral-400 px-4 py-2 text-sm outline-none focus:border-[#4a90c4]"
            />
            <button type="button" onClick={() => void aggiungiCategoria()} disabled={creoCategoria || !nuovaCategoria.trim()}
              className="rounded-full border border-neutral-300 px-3 py-2 text-sm text-neutral-700 disabled:opacity-40">
              {creoCategoria ? "Creo…" : "Aggiungi"}
            </button>
            <a href="/admin/categorie" className="text-xs text-neutral-500 underline">Gestisci le categorie</a>
            {erroreCategoria && <span className="text-xs text-red-600" role="alert">{erroreCategoria}</span>}
          </div>
        )}
      </div>

      {/* ══════════════════════════════════════════════════════════
          6) TUTTO IL RESTO — slug, citation banner.
          Da qui in giu' i campi/strumenti meno usati nel quotidiano.
          ══════════════════════════════════════════════════════════ */}

      {/* Slug */}
      <div>
        <label className="block text-base sm:text-sm font-semibold text-neutral-700 mb-1.5">Slug</label>
        <AutoGrowTextarea
          value={form.slug}
          onChange={(e) => update("slug", e.target.value.replace(/\n/g, ""))}
          minRows={2}
          className="w-full rounded-lg border border-neutral-300 px-4 py-3 text-base sm:text-sm leading-snug break-all font-mono focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
        />
      </div>

      {/* Citation-status banner (C1/C11): mostrato solo quando il backend ha
          etichettato la sorgente con uno dei nuovi descriptionSource AI_*.
          Per i legacy MANUAL/TEXT_EXTRACT/AI_SUGGESTION il banner è neutro. */}
      {originalData?.descriptionSource && (() => {
        const bp = descriptionSourceBadgeProps(originalData.descriptionSource);
        const isNewState = bp && ["ok", "warn", "err"].includes(bp.meta.tone);
        if (!bp || !isNewState) return null;
        const toneToBanner =
          bp.meta.tone === "ok"
            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
            : bp.meta.tone === "warn"
            ? "bg-amber-50 border-amber-200 text-amber-800"
            : "bg-red-50 border-red-200 text-red-800";
        return (
          <div className={`border rounded-xl px-4 py-3 text-xs leading-snug ${toneToBanner}`}>
            <div className="font-semibold mb-0.5">
              {bp.meta.icon} {bp.meta.label}
            </div>
            <div className="opacity-90">{bp.meta.hint}</div>
          </div>
        );
      })()}

      {/* ══════════════════════════════════════════════════════════
          SEZIONE 2: STRUMENTI AUSILIARI
          Tutto ciò che non è metadato/contenuto puro: pubblicazione
          social, score AI, sorgenti contenuto, media allegati,
          visualizzazione immagine nel dettaglio, feedback AI.
          Posizionato qui sotto per non intralciare l'editing rapido.
          ══════════════════════════════════════════════════════════ */}
      {approfondimentoId && originalData && (
        <div className="pt-4 border-t border-neutral-200">
          <h3 className="text-xs font-bold uppercase tracking-wider text-neutral-500 mb-3">
            Strumenti aggiuntivi
          </h3>
        </div>
      )}

      {/* Social publishing — visibile solo dopo che l'approfondimento è stato
          creato. I bottoni sono auto-disabilitati se status !== PUBLISHED. */}
      {approfondimentoId && originalData && (
        <div className="rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
          <span className="text-xs text-neutral-500 font-medium">Condividi sui social</span>
          <SocialPublishButtons
            entityType="approfondimenti"
            idOrSlug={originalData.id}
            status={form.status}
            facebookPostId={originalData.facebookPostId}
            facebookPublishedAt={originalData.facebookPublishedAt}
            instagramMediaId={originalData.instagramMediaId}
            instagramPublishedAt={originalData.instagramPublishedAt}
            onPublished={() => {
              if (originalData?.id) {
                api.approfondimenti.adminById(originalData.id).then((fresh) => {
                  setOriginalData(fresh);
                }).catch(() => {});
              }
            }}
          />
        </div>
      )}

      {/* AI Score Panel (from existing feedback or latestAiFeedback) */}
      {sito.storico && hasAiData && approfondimentoId && (feedbackList.length > 0 || originalData?.latestAiFeedback) && (
        <AiScorePanel feedbackList={feedbackList} latestSummary={originalData?.latestAiFeedback} aiProvider={originalData?.aiProvider} />
      )}

      {/* Content Source Switcher */}
      {(aiSuggestion?.contenuto || originalData?.textExtract) && (
        <ContentSourceSwitcher aiSuggestion={aiSuggestion} textExtract={originalData?.textExtract ?? null}
          currentSource={form.descriptionSource} onSelect={handleContentSourceSelect} />
      )}

      {/* Media allegati: sempre visibile quando stiamo editando un
          approfondimento esistente. Gestisce rigenerazione screenshot,
          upload immagine custom, upload/sostituzione PDF. */}
      {approfondimentoId && originalData && (
        <MediaAttachmentsPanel
          approfondimentoId={approfondimentoId}
          data={originalData}
          onUpdated={(updated) => {
            setOriginalData(updated);
            setSuccess("Media aggiornato!");
            setTimeout(() => setSuccess(null), 3000);
          }}
          onError={(msg) => setError(msg)}
        />
      )}

      {/* Visualizzazione immagine nel dettaglio pubblico (/approfondimenti/[slug]). */}
      <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-4">
        <div className="flex items-start justify-between gap-3 flex-wrap mb-2">
          <div>
            <h4 className="text-sm font-bold text-neutral-700 flex items-center gap-2">
              Immagine nella pagina di dettaglio
            </h4>
            <p className="text-[11px] text-neutral-500 leading-snug mt-0.5">
              Per default l&apos;immagine NON viene mostrata nella pagina di dettaglio
              dell&apos;approfondimento. Scegli se mostrarla a tutta larghezza o centrata.
            </p>
          </div>
          <span
            className={`text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full whitespace-nowrap self-start ${
              form.detailImageMode === "HIDDEN"
                ? "bg-neutral-200 text-neutral-600"
                : "bg-emerald-100 text-emerald-700 border border-emerald-200"
            }`}
          >
            {form.detailImageMode === "HIDDEN"
              ? "✕ Nascosta"
              : form.detailImageMode === "CENTERED"
              ? "◎ Centrata"
              : "▭ Intera"}
          </span>
        </div>
        <div className="inline-flex rounded-lg border border-neutral-300 overflow-hidden text-xs font-semibold">
          {([
            { v: "HIDDEN", label: "Nascosta", icon: "✕" },
            { v: "FULL", label: "A larghezza intera", icon: "▭" },
            { v: "CENTERED", label: "Centrata", icon: "◎" },
          ] as { v: "HIDDEN" | "FULL" | "CENTERED"; label: string; icon: string }[]).map((opt, i) => (
            <button
              key={opt.v}
              type="button"
              onClick={() => update("detailImageMode", opt.v)}
              className={`px-3 py-2 transition-colors ${i > 0 ? "border-l border-neutral-300" : ""} ${
                form.detailImageMode === opt.v
                  ? "bg-[#1a3a5c] text-white"
                  : "bg-white text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              {opt.icon} {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Inline Feedback */}
      {approfondimentoId && originalData && hasAiData && (
        <InlineFeedbackPanel approfondimentoId={originalData.id} feedbackList={feedbackList} onFeedbackSubmitted={loadFeedback} />
      )}

      {/* Actions */}
      <div className="barra-azioni flex items-center gap-3 pt-4 border-t border-neutral-200">
        <button type="submit" disabled={saving}
          className="bg-emerald-600 text-white px-6 py-2.5 rounded-lg hover:bg-emerald-700 transition-colors text-sm font-semibold disabled:opacity-50">
          {saving ? "Salvataggio…" : approfondimentoId ? "Salva modifiche" : sito.storico ? "Crea approfondimento" : "Crea news"}
        </button>
        <button type="button" onClick={() => router.push("/admin/approfondimenti")}
          className="px-6 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition-colors">
          ← Torna alla lista
        </button>
        {approfondimentoId && (
          <button type="button" onClick={handleDelete} disabled={deleting}
            className="ml-auto bg-red-50 text-red-600 px-5 py-2.5 rounded-lg hover:bg-red-100 border border-red-200 transition-colors text-sm font-medium disabled:opacity-50">
            {deleting ? "Eliminazione…" : "Elimina"}
          </button>
        )}
      </div>

      {/* Certifica correzione — modal di training AI */}
      {certifyOpen && originalData && (
        <CertifyCorrectionModal
          approfondimentoId={originalData.id}
          current={{
            titolo: form.titolo,
            contenuto: form.contenuto,
            fonte: form.fonte,
            autori: form.autori.split(",").map((s) => s.trim()).filter(Boolean),
            data: form.data,
          }}
          aiSuggestion={aiSuggestion}
          onClose={() => setCertifyOpen(false)}
          onSuccess={(memId) => {
            setCertifyOpen(false);
            setSuccess(`Correzione #${memId} certificata — sara' usata come esempio AI nei prossimi articoli simili.`);
            setTimeout(() => setSuccess(null), 5000);
            // Ricarica l'approfondimento: il backend ha applicato le modifiche
            // e rinfrescato l'embedding → aggiornare originalData assicura che
            // l'AiScorePanel rifletta eventuali re-scoring downstream.
            if (originalData.id) {
              api.approfondimenti.adminById(originalData.id).then(setOriginalData).catch(() => {});
            }
          }}
        />
      )}
    </form>
  );
}
