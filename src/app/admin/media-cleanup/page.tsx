"use client";

/*
 * /admin/media-cleanup
 *
 * Cruscotto admin per la gestione dei file di supporto sul volume condiviso
 * col microservizio screenshot-service:
 *
 *   - PNG screenshot orfani (presenti su disco ma non referenziati da
 *     alcun Media row);
 *   - HTML prefetch vecchi (transienti, oltre il TTL della cache di
 *     prefetch sono orfani per definizione).
 *
 * Tre funzioni:
 *
 *   1) ANTEPRIMA (dry-run) — l'admin clicca "Anteprima" e vede QUANTI file
 *      sarebbero rimossi e quanto spazio liberato, senza cancellare nulla.
 *      Reso indispensabile dal fatto che la pulizia e' irreversibile e in
 *      caso di bug del filtro orphan rischierebbe di portare via screenshot
 *      validi.
 *
 *   2) PULIZIA — bottone separato che esegue per davvero la cancellazione,
 *      con conferma esplicita. Idempotente: chiamarla due volte di seguito
 *      non danneggia nulla.
 *
 *   3) SCHEDULE — toggle on/off della pulizia oraria automatica. Off di
 *      default lato backend (l'admin la attiva qui solo se il volume
 *      cresce in modo gestibile). La UI mostra anche il timestamp e il
 *      summary dell'ultimo run automatico, così l'admin verifica che il
 *      cron sta girando davvero.
 */

import { useCallback, useEffect, useState } from "react";
import { api, type MediaCleanupResult, type MediaCleanupScheduleState } from "@/lib/api";

/** Formatta i bytes in unità human (B/KB/MB/GB). */
function fmtBytes(n: number): string {
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let v = n;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v.toFixed(v >= 100 ? 0 : 1)} ${units[i]}`;
}

function fmtDateTime(iso: string | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("it-IT", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function AdminMediaCleanupPage() {
  // ── Anteprima ─────────────────────────────────────────────
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<MediaCleanupResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  // ── Esecuzione ───────────────────────────────────────────
  const [runLoading, setRunLoading] = useState(false);
  const [runResult, setRunResult] = useState<MediaCleanupResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  // ── Schedule ─────────────────────────────────────────────
  const [schedule, setSchedule] = useState<MediaCleanupScheduleState | null>(null);
  const [scheduleLoading, setScheduleLoading] = useState(true);
  const [scheduleToggling, setScheduleToggling] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  const loadSchedule = useCallback(() => {
    setScheduleLoading(true);
    setScheduleError(null);
    api.mediaCleanup
      .getSchedule()
      .then(setSchedule)
      .catch((err) => setScheduleError(err instanceof Error ? err.message : String(err)))
      .finally(() => setScheduleLoading(false));
  }, []);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  const handlePreview = async () => {
    setPreviewLoading(true);
    setPreviewError(null);
    setRunResult(null); // se l'admin rifa una preview dopo aver eseguito,
    // azzeriamo la card "ultimo run" per non confondere
    try {
      const res = await api.mediaCleanup.preview();
      setPreview(res);
    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : "Anteprima fallita");
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleRun = async () => {
    if (!preview) {
      // Se non c'e' una preview, chiediamo conferma generica
      if (!confirm(
        "Eseguire la pulizia globale dei file orfani?\n\n" +
        "• PNG screenshot non referenziati da alcun approfondimento verranno cancellati.\n" +
        "• HTML prefetch piu' vecchi di 60 minuti verranno cancellati.\n\n" +
        "L'operazione e' irreversibile. Premi prima \"Anteprima\" per vedere cosa verra' rimosso."
      )) return;
    } else {
      // Con preview, mostriamo i numeri concreti
      const msg =
        `Confermi la pulizia di ${preview.totalDeleted} file (${preview.freedMb.toFixed(2)} MB)?\n\n` +
        `• ${preview.deletedPngs.length} PNG orfani\n` +
        `• ${preview.deletedHtml.length} HTML vecchi\n\n` +
        `L'operazione e' irreversibile.`;
      if (!confirm(msg)) return;
    }

    setRunLoading(true);
    setRunError(null);
    try {
      const res = await api.mediaCleanup.run();
      setRunResult(res);
      // Dopo l'esecuzione invalidiamo la preview: i candidati sono stati
      // rimossi, una nuova preview tornerebbe (idealmente) vuota.
      setPreview(null);
    } catch (err) {
      setRunError(err instanceof Error ? err.message : "Pulizia fallita");
    } finally {
      setRunLoading(false);
    }
  };

  const handleToggleSchedule = async () => {
    if (!schedule) return;
    const turningOn = !schedule.active;
    if (turningOn) {
      if (!confirm(
        "Attivare la pulizia oraria automatica?\n\n" +
        "Ogni ora il backend cancellera' automaticamente i PNG orfani e gli HTML " +
        "vecchi sul volume. La toggle si resetta al default \"off\" al riavvio del " +
        "backend (per persistere il default cambia la env MEDIA_CLEANUP_SCHEDULE_ENABLED)."
      )) return;
    }

    setScheduleToggling(true);
    setScheduleError(null);
    try {
      const res = await api.mediaCleanup.setSchedule(turningOn);
      // Aggiorniamo solo il campo active; lastRun/lastRunAt arrivano col
      // prossimo getSchedule (sara' aggiornato dal job all'ora successiva).
      setSchedule((s) => (s ? { ...s, active: res.active } : { active: res.active }));
    } catch (err) {
      setScheduleError(err instanceof Error ? err.message : "Toggle schedule fallito");
    } finally {
      setScheduleToggling(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-[#1a3a5c]">Pulizia file di supporto</h2>
          <p className="text-sm text-neutral-500 mt-0.5">
            Rimuove screenshot PNG orfani e HTML prefetch vecchi sul volume condiviso col servizio screenshot.
          </p>
        </div>
        <button
          onClick={loadSchedule}
          disabled={scheduleLoading}
          className="inline-flex items-center gap-2 bg-white border border-neutral-200 text-neutral-700 px-4 py-2 rounded-lg hover:bg-neutral-50 transition-colors text-sm font-medium disabled:opacity-50"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className={`h-4 w-4 ${scheduleLoading ? "animate-spin" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
            />
          </svg>
          Aggiorna
        </button>
      </div>

      {/* ── Pulizia manuale ─────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 mb-6">
        <h3 className="text-sm font-semibold text-neutral-800 mb-1">Pulizia manuale</h3>
        <p className="text-xs text-neutral-500 mb-4 leading-relaxed">
          Premi <strong>Anteprima</strong> per vedere quanti file orfani sono presenti senza cancellare nulla.
          Poi <strong>Esegui pulizia</strong> per rimuoverli davvero. Sono cancellati solo i PNG non referenziati
          da alcun approfondimento e gli HTML prefetch piu' vecchi di 60 minuti.
        </p>

        <div className="flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            onClick={handlePreview}
            disabled={previewLoading || runLoading}
            className="inline-flex items-center gap-2 bg-white border border-neutral-300 text-neutral-700 px-4 py-2 rounded-lg hover:bg-neutral-50 transition-colors text-sm font-medium disabled:opacity-50"
          >
            {previewLoading ? "⏳ Scansione…" : "🔍 Anteprima"}
          </button>
          <button
            type="button"
            onClick={handleRun}
            disabled={runLoading || previewLoading}
            className="inline-flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors text-sm font-semibold disabled:opacity-50"
          >
            {runLoading ? "⏳ Pulizia in corso…" : "🗑 Esegui pulizia"}
          </button>
        </div>

        {previewError && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {previewError}
          </div>
        )}
        {runError && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {runError}
          </div>
        )}

        {/* Preview result */}
        {preview && !runResult && (
          <ResultCard
            title="Anteprima"
            tone="amber"
            summary={preview}
            description="Questi file verranno rimossi se confermi la pulizia."
          />
        )}

        {/* Run result */}
        {runResult && (
          <ResultCard
            title="Pulizia eseguita"
            tone="emerald"
            summary={runResult}
            description="File rimossi con successo."
          />
        )}
      </div>

      {/* ── Schedule ─────────────────────────────────────────── */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap mb-3">
          <div>
            <h3 className="text-sm font-semibold text-neutral-800 mb-1">Pulizia automatica oraria</h3>
            <p className="text-xs text-neutral-500 leading-relaxed max-w-xl">
              Quando attiva, il backend esegue la pulizia globale ogni ora in background. Il toggle si
              resetta al default <strong>off</strong> al riavvio del backend; per persistere modifica la
              variabile d&apos;ambiente <code className="font-mono text-[10px] bg-neutral-100 px-1 py-0.5 rounded">MEDIA_CLEANUP_SCHEDULE_ENABLED</code>.
            </p>
          </div>
          <div>
            <ScheduleToggle
              active={schedule?.active ?? false}
              loading={scheduleLoading || scheduleToggling}
              onToggle={handleToggleSchedule}
            />
          </div>
        </div>

        {scheduleError && (
          <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {scheduleError}
          </div>
        )}

        {/* Ultimo run automatico */}
        <div className="mt-2 rounded-lg border border-neutral-200 bg-neutral-50 p-3">
          <div className="text-[10px] uppercase font-semibold text-neutral-500 mb-1">Ultimo run automatico</div>
          {scheduleLoading ? (
            <p className="text-xs text-neutral-500">Caricamento…</p>
          ) : schedule?.lastRunAt ? (
            <div className="text-xs text-neutral-700 space-y-0.5">
              <div>
                <span className="font-medium">Quando:</span> {fmtDateTime(schedule.lastRunAt)}
              </div>
              {schedule.lastRun && (
                <>
                  <div>
                    <span className="font-medium">File rimossi:</span> {schedule.lastRun.totalDeleted}
                    {" "}({schedule.lastRun.deletedPngs.length} PNG, {schedule.lastRun.deletedHtml.length} HTML)
                  </div>
                  <div>
                    <span className="font-medium">Spazio liberato:</span> {fmtBytes(schedule.lastRun.freedBytes)}
                  </div>
                  <div>
                    <span className="font-medium">Durata:</span> {schedule.lastRun.durationMs} ms
                  </div>
                </>
              )}
            </div>
          ) : (
            <p className="text-xs text-neutral-500 italic">
              Nessun run automatico ancora eseguito.
              {schedule?.active === false && " Attiva la pulizia oraria per cominciare."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────── */

function ResultCard({
  title,
  tone,
  summary,
  description,
}: {
  title: string;
  tone: "amber" | "emerald";
  summary: MediaCleanupResult;
  description?: string;
}) {
  const palette = tone === "amber"
    ? { bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-800", label: "text-amber-700" }
    : { bg: "bg-emerald-50", border: "border-emerald-200", text: "text-emerald-800", label: "text-emerald-700" };

  return (
    <div className={`rounded-lg border ${palette.border} ${palette.bg} p-4 space-y-3`}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className={`text-xs font-bold uppercase tracking-wide ${palette.text}`}>{title}</div>
        <div className={`text-xs ${palette.label}`}>
          {summary.durationMs} ms
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="PNG" value={summary.deletedPngs.length} tone={palette.text} />
        <Stat label="HTML" value={summary.deletedHtml.length} tone={palette.text} />
        <Stat label="Totale" value={summary.totalDeleted} tone={palette.text} />
        <Stat label="Liberato" value={fmtBytes(summary.freedBytes)} tone={palette.text} />
      </div>

      {description && (
        <p className={`text-xs ${palette.label}`}>{description}</p>
      )}

      {/* Elenco compatto dei primi N path, espandibile */}
      {(summary.deletedPngs.length > 0 || summary.deletedHtml.length > 0) && (
        <details className="mt-2">
          <summary className={`cursor-pointer text-xs font-medium ${palette.label}`}>
            Mostra elenco file ({summary.totalDeleted})
          </summary>
          <div className="mt-2 space-y-2 text-[11px] font-mono text-neutral-700 max-h-72 overflow-auto">
            {summary.deletedPngs.length > 0 && (
              <div>
                <div className="text-[10px] uppercase font-bold text-neutral-500 mb-1">PNG ({summary.deletedPngs.length})</div>
                <ul className="space-y-0.5">
                  {summary.deletedPngs.map((p) => (
                    <li key={p} className="truncate" title={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
            {summary.deletedHtml.length > 0 && (
              <div>
                <div className="text-[10px] uppercase font-bold text-neutral-500 mb-1">HTML ({summary.deletedHtml.length})</div>
                <ul className="space-y-0.5">
                  {summary.deletedHtml.map((p) => (
                    <li key={p} className="truncate" title={p}>{p}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </details>
      )}
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <div>
      <div className={`text-xl font-bold ${tone}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</div>
    </div>
  );
}

function ScheduleToggle({
  active,
  loading,
  onToggle,
}: {
  active: boolean;
  loading: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      disabled={loading}
      className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-colors disabled:opacity-50 ${
        active
          ? "bg-emerald-600 text-white hover:bg-emerald-700"
          : "bg-neutral-200 text-neutral-700 hover:bg-neutral-300"
      }`}
    >
      <span
        className={`inline-block w-2.5 h-2.5 rounded-full ${
          active ? "bg-white animate-pulse" : "bg-neutral-400"
        }`}
      />
      {loading ? "⏳…" : active ? "Attiva" : "Disattivata"}
    </button>
  );
}
