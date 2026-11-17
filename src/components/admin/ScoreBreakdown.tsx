/**
 * ScoreBreakdown — visualizzazione per-campo dei punteggi AIFeedback v2.
 *
 * Scopo: sostituire il singolo "autoScore 0..10" con 5 barre [0..100%] una
 * per campo (titolo, autori, data, fonte, contenuto). Rende trasparente
 * *perché* lo score finale è alto o basso.
 *
 * Stati visivi:
 *   - requiresReview = true      → banner giallo "richiede revisione manuale"
 *                                  (embedding mancante, score non attendibile).
 *   - scoringVersion = "v1"      → banner grigio "scoring legacy" e barre
 *                                  nascoste (i campi breakdown non esistono).
 *   - scoringVersion = "v2"      → barre piene + punteggio globale.
 *
 * Colori barra:
 *   ≥ 0.80 → emerald  (ottimo)
 *   ≥ 0.55 → amber    (mediocre / da verificare)
 *   <  0.55 → red     (da correggere)
 *   null    → neutral (campo non valutabile in questo record)
 *
 * Design intenzionalmente self-contained (nessuna dep esterna oltre Tailwind):
 * può essere montato sia nella dashboard AI feedback, sia dentro l'editor
 * di un approfondimento, sia eventualmente in pagine di audit.
 */

import type { AiFeedbackDto, AiFeedbackSummary } from "@/lib/api";

type MaybeSummary = Pick<
  AiFeedbackSummary,
  "scoreTitolo" | "scoreAutori" | "scoreData" | "scoreFonte" | "scoreContenuto" |
  "requiresReview" | "scoringVersion" | "autoScore"
>;

type Input = AiFeedbackDto | MaybeSummary;

interface Row {
  key: string;
  label: string;
  icon: string;
  value: number | null | undefined;
}

function buildRows(input: Input): Row[] {
  return [
    { key: "titolo",    label: "Titolo",    icon: "📝", value: input.scoreTitolo    ?? null },
    { key: "autori",    label: "Autori",    icon: "👤", value: input.scoreAutori    ?? null },
    { key: "data",      label: "Data",      icon: "📅", value: input.scoreData      ?? null },
    { key: "fonte",     label: "Fonte",     icon: "🏛",  value: input.scoreFonte     ?? null },
    { key: "contenuto", label: "Contenuto", icon: "📄", value: input.scoreContenuto ?? null },
  ];
}

function barClasses(v: number | null | undefined): { bar: string; text: string } {
  if (v == null)      return { bar: "bg-neutral-200",  text: "text-neutral-400" };
  if (v >= 0.80)      return { bar: "bg-emerald-500", text: "text-emerald-700" };
  if (v >= 0.55)      return { bar: "bg-amber-400",   text: "text-amber-700"   };
  return                       { bar: "bg-red-400",     text: "text-red-700"     };
}

/** Overall confidence traffic-light (verde/giallo/rosso) su autoScore 0..10. */
function OverallBadge({ autoScore, requiresReview }: { autoScore: number | null | undefined; requiresReview: boolean }) {
  if (requiresReview) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
        ⚠ Revisione richiesta
      </span>
    );
  }
  if (autoScore == null) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-500 border border-neutral-200">
        N/A
      </span>
    );
  }
  const color =
    autoScore >= 7 ? "bg-emerald-100 text-emerald-800 border-emerald-200" :
    autoScore >= 4 ? "bg-amber-100 text-amber-800 border-amber-200" :
                     "bg-red-100 text-red-800 border-red-200";
  const icon = autoScore >= 7 ? "●" : autoScore >= 4 ? "●" : "●";
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${color}`}>
      <span>{icon}</span>
      {autoScore.toFixed(1)} / 10
    </span>
  );
}

export interface ScoreBreakdownProps {
  /** Feedback da visualizzare (DTO completo o summary parziale). */
  feedback: Input;
  /** Se true mostra la variante compatta (solo barre, no banner). */
  compact?: boolean;
  /** Titolo opzionale. Default "Breakdown punteggio AI". */
  title?: string;
  /** className aggiuntive per il contenitore. */
  className?: string;
}

export function ScoreBreakdown({
  feedback,
  compact = false,
  title = "Breakdown punteggio AI",
  className = "",
}: ScoreBreakdownProps) {
  const rows = buildRows(feedback);
  const isV1 = feedback.scoringVersion === "v1";
  const requiresReview = Boolean(feedback.requiresReview);
  const autoScore = feedback.autoScore ?? null;

  // Se v1 e non abbiamo breakdown, mostriamo solo il banner legacy.
  const allRowsNull = rows.every((r) => r.value == null);

  return (
    <div className={`${className}`}>
      {!compact && (
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-neutral-500">{title}</h4>
          <div className="flex items-center gap-2">
            {feedback.scoringVersion && (
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                isV1 ? "bg-neutral-200 text-neutral-600" : "bg-indigo-100 text-indigo-700"
              }`}>
                {feedback.scoringVersion}
              </span>
            )}
            <OverallBadge autoScore={autoScore} requiresReview={requiresReview} />
          </div>
        </div>
      )}

      {/* Warning banners */}
      {!compact && requiresReview && (
        <div className="mb-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <span className="font-semibold">Richiede revisione manuale:</span>{" "}
          lo scoring automatico non è attendibile (embedding mancante o testo troppo
          corto). Valuta il contenuto e salva un rating manuale.
        </div>
      )}
      {!compact && isV1 && allRowsNull && (
        <div className="mb-2 rounded-md border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
          <span className="font-semibold">Scoring legacy (v1):</span>{" "}
          questo feedback è stato calcolato con la formula deterministica.
          I dati per-campo non sono disponibili — ricalcola con v2 per il breakdown completo.
        </div>
      )}

      {/* Bars */}
      <div className="space-y-1.5">
        {rows.map((r) => {
          const cls = barClasses(r.value);
          const pct = r.value != null ? Math.round(r.value * 100) : 0;
          const isNull = r.value == null;
          return (
            <div key={r.key} className="flex items-center gap-2 text-xs">
              <span className="w-20 flex items-center gap-1 text-neutral-600">
                <span aria-hidden>{r.icon}</span>
                <span className="font-medium">{r.label}</span>
              </span>
              <div className="flex-1 h-2 bg-neutral-100 rounded-full overflow-hidden relative">
                <div
                  className={`h-full rounded-full transition-all ${cls.bar}`}
                  style={{ width: isNull ? "100%" : `${pct}%`, opacity: isNull ? 0.4 : 1 }}
                />
                {isNull && (
                  <div className="absolute inset-0 flex items-center justify-center text-[9px] uppercase tracking-wider text-neutral-400">
                    non valutabile
                  </div>
                )}
              </div>
              <span className={`w-10 text-right font-semibold tabular-nums ${cls.text}`}>
                {isNull ? "—" : `${pct}%`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default ScoreBreakdown;
