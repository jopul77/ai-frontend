"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type AiStatsProviderRow, type AiStatsResponse } from "@/lib/api";

/**
 * Pagina admin /admin/ai-stats.
 *
 * Mostra il citation rate per provider AI (Gemini + fallback chain).
 * Backend: GET /api/admin/ai-stats[?days=N] — aggregato server-side.
 *
 * Serve a capire quale provider rispetta meglio la regola della citazione
 * verbatim: sopra il 70% si considera buono (verde), 50–70% accettabile
 * (giallo), sotto il 50% problematico (rosso). In base ai numeri qui
 * l'editore può riordinare:
 *   - app.ai.fallback-order        (catena AI summary)
 *   - app.ai.ocr-fallback-order    (catena OCR vision)
 * mettendo davanti i provider con citation rate più alto.
 *
 * Filtro temporale: 7 / 30 / 90 giorni / tutto. La preferenza è
 * persistente in localStorage così l'editor riapre la pagina con la
 * finestra preferita.
 *
 * Pattern UI coerente con admin/queue-monitor (stesso bottone Refresh,
 * stesso colore primario #1a3a5c, stesso messaggio di errore).
 */

type TimeWindow = 7 | 30 | 90 | null;

const WINDOW_OPTIONS: Array<{ days: TimeWindow; label: string }> = [
  { days: 7, label: "7 giorni" },
  { days: 30, label: "30 giorni" },
  { days: 90, label: "90 giorni" },
  { days: null, label: "Tutto" },
];

const PREF_KEY = "admin.ai-stats.window";

export default function AdminAiStatsPage() {
  const [windowDays, setWindowDays] = useState<TimeWindow>(30);
  const [data, setData] = useState<AiStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Ripristino preferenza salvata
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(PREF_KEY);
    if (saved === null) return;
    if (saved === "all") setWindowDays(null);
    else {
      const n = Number.parseInt(saved, 10);
      if ([7, 30, 90].includes(n)) setWindowDays(n as TimeWindow);
    }
  }, []);

  const persistWindow = (w: TimeWindow) => {
    setWindowDays(w);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PREF_KEY, w === null ? "all" : String(w));
    }
  };

  const load = useCallback(() => {
    setLoading(true);
    api.aiStats
      .fetch(windowDays ?? undefined)
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : String(err)),
      )
      .finally(() => setLoading(false));
  }, [windowDays]);

  useEffect(() => {
    load();
  }, [load]);

  const sortedProviders = useMemo(() => {
    if (!data) return [];
    // Già ordinato server-side per total desc; manteniamo ma teniamo
    // FALLBACK_SCRAPING / EXTRACTION_TOO_SHORT in fondo perché non sono
    // veri provider AI ma esiti di degrado.
    const tail = new Set(["FALLBACK_SCRAPING", "EXTRACTION_TOO_SHORT", "UNKNOWN"]);
    const head = data.providers.filter((p) => !tail.has(p.provider));
    const rest = data.providers.filter((p) => tail.has(p.provider));
    return [...head, ...rest];
  }, [data]);

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">AI stats</h2>
        <button
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium disabled:opacity-50"
        >
          {loading ? "Carico…" : "Refresh"}
        </button>
      </div>

      <p className="text-sm text-neutral-500 mb-4">
        Citation rate per provider AI sui campi <code>ai_provider</code> e{" "}
        <code>description_source</code> della tabella <code>approfondimenti</code>.
        Sopra il 70% va bene; sotto il 50% conviene rivedere il prompt
        o riordinare la catena di fallback.
      </p>

      {/* Filtro finestra temporale */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <span className="text-xs text-neutral-500 uppercase mr-1">Finestra:</span>
        {WINDOW_OPTIONS.map((opt) => {
          const active = windowDays === opt.days;
          return (
            <button
              key={String(opt.days)}
              type="button"
              onClick={() => persistWindow(opt.days)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                active
                  ? "bg-[#1a3a5c] text-white"
                  : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="text-sm text-neutral-500">Caricamento…</div>
      )}

      {data && (
        <>
          {/* Riepilogo grand total */}
          <div className="rounded-xl border border-neutral-200 bg-white p-4 mb-6">
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
              <div>
                <div className="text-xs text-neutral-500 uppercase">
                  Approfondimenti{" "}
                  {data.windowDays
                    ? `(ultimi ${data.windowDays} giorni)`
                    : "(tutto lo storico)"}
                </div>
                <div className="text-2xl font-bold text-[#1a3a5c]">
                  {data.grandTotal.toLocaleString("it-IT")}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500 uppercase">
                  Con citazione verificata
                </div>
                <div className="text-2xl font-bold text-[#1a3a5c]">
                  {data.grandWithCitation.toLocaleString("it-IT")}
                </div>
              </div>
              <div>
                <div className="text-xs text-neutral-500 uppercase">
                  Citation rate complessivo
                </div>
                <RateBadge rate={data.overallCitationRate} large />
              </div>
            </div>
          </div>

          {/* Tabella per-provider */}
          {sortedProviders.length === 0 ? (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-6 text-sm text-neutral-500 text-center">
              Nessun dato per la finestra selezionata.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-neutral-600">
                  <tr>
                    <Th className="text-left">Provider</Th>
                    <Th>Total</Th>
                    <Th>With citation</Th>
                    <Th title="Citazioni recuperate al secondo pass (D5)">Repaired</Th>
                    <Th>No citation</Th>
                    <Th>Truncated</Th>
                    <Th>Low conf.</Th>
                    <Th>User suppl.</Th>
                    <Th>Other</Th>
                    <Th>Citation rate</Th>
                  </tr>
                </thead>
                <tbody>
                  {sortedProviders.map((p) => (
                    <ProviderRow key={p.provider} row={p} />
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <p className="text-xs text-neutral-400 mt-4">
            <span className="font-mono">FALLBACK_SCRAPING</span> e{" "}
            <span className="font-mono">EXTRACTION_TOO_SHORT</span> non sono
            veri provider AI ma esiti di degrado: il primo è il fallback
            quando tutti i provider AI falliscono, il secondo è il bypass
            quando l'estrazione HTML è troppo povera per chiamare l'AI.
          </p>
        </>
      )}
    </div>
  );
}

// ── Sub-componenti ────────────────────────────────────────────

function ProviderRow({ row }: { row: AiStatsProviderRow }) {
  return (
    <tr className="border-t border-neutral-200 hover:bg-neutral-50">
      <Td className="text-left">
        <span className="font-mono text-[#1a3a5c] font-semibold">
          {row.provider}
        </span>
      </Td>
      <Td>{row.total.toLocaleString("it-IT")}</Td>
      <Td className="text-green-700">{row.withCitation.toLocaleString("it-IT")}</Td>
      <Td className="text-emerald-600">{row.repaired.toLocaleString("it-IT")}</Td>
      <Td className="text-amber-700">{row.noCitation.toLocaleString("it-IT")}</Td>
      <Td className="text-neutral-600">{row.truncated.toLocaleString("it-IT")}</Td>
      <Td className="text-neutral-600">
        {row.lowConfidence.toLocaleString("it-IT")}
      </Td>
      <Td className="text-neutral-600">
        {row.userSupplied.toLocaleString("it-IT")}
      </Td>
      <Td className="text-neutral-400">{row.other.toLocaleString("it-IT")}</Td>
      <Td>
        <RateBadge rate={row.citationRate} />
      </Td>
    </tr>
  );
}

function RateBadge({
  rate,
  large,
}: {
  rate: number | null;
  large?: boolean;
}) {
  if (rate === null) {
    return (
      <span
        className={`inline-block rounded ${
          large ? "px-3 py-1 text-base" : "px-2 py-0.5 text-xs"
        } bg-neutral-100 text-neutral-500`}
      >
        n/a
      </span>
    );
  }
  const pct = Math.round(rate * 100);
  let cls = "bg-red-100 text-red-700";
  if (rate >= 0.7) cls = "bg-green-100 text-green-700";
  else if (rate >= 0.5) cls = "bg-amber-100 text-amber-700";
  return (
    <span
      className={`inline-block rounded font-semibold ${
        large ? "px-3 py-1 text-base" : "px-2 py-0.5 text-xs"
      } ${cls}`}
    >
      {pct}%
    </span>
  );
}

function Th({
                children,
                className,
                ...props
            }: React.ThHTMLAttributes<HTMLTableCellElement>) {
    return (
        <th
            className={`px-3 py-2 text-xs font-medium uppercase tracking-wide ${
                className ?? "text-center"
            }`}
            {...props}
        >
            {children}
        </th>
    );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`px-3 py-2 ${className ?? "text-center"}`}>{children}</td>
  );
}
