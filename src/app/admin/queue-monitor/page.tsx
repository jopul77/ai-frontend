"use client";

import { useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";

/**
 * Pagina admin /admin/queue-monitor (Q-PR4).
 *
 * Mostra il backlog corrente per ogni stage della pipeline a code
 * (screenshot/ai/embedding/whatsapp.reply) + count DLQ.
 * Click su una DLQ apre il dettaglio dei messaggi pendenti (preview body
 * troncato + correlationId).
 *
 * Polling automatico ogni 10s. Replay/discard messaggi DLQ NON sono
 * implementati lato UI: per ora l'editor li gestisce via la console
 * Artemis (http://localhost:8161 in dev, tunnel SSH in prod).
 */

type QueueDepth = {
  main: number;
  dlq: number;
  reachable: boolean;
};

type DlqMessage = {
  correlationId: string | null;
  bodyPreview: string | null;
};

type StatsResponse = Record<string, QueueDepth>;

const STAGE_LABELS: Record<string, string> = {
  "screenshot.requested": "Screenshot",
  "ai.requested": "AI",
  "embedding.requested": "Embedding",
  "whatsapp.reply.requested": "WhatsApp Reply",
};

const DLQ_NAMES: Record<string, string> = {
  "screenshot.requested": "screenshot.dlq",
  "ai.requested": "ai.dlq",
  "embedding.requested": "embedding.dlq",
  "whatsapp.reply.requested": "whatsapp.reply.dlq",
};

export default function AdminQueueMonitorPage() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openDlq, setOpenDlq] = useState<string | null>(null);
  const [dlqMessages, setDlqMessages] = useState<DlqMessage[] | null>(null);
  const [dlqLoading, setDlqLoading] = useState(false);

  // Le chiamate passano per `api.queueMonitor.*` che usano internamente
  // il route handler /api/cms/* che inietta il Bearer Keycloak. Non
  // serve gestire il token qui (vs. fetch raw che dava 401 contro
  // l'endpoint protetto da api-admin-root).

  const loadStats = useCallback(() => {
    api.queueMonitor
        .stats()
        .then((data: StatsResponse) => {
          setStats(data);
          setError(null);
        })
        .catch((err) => setError(err instanceof Error ? err.message : String(err)))
        .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadStats();
    const id = setInterval(loadStats, 10_000);
    return () => clearInterval(id);
  }, [loadStats]);

  const openDlqPanel = (dlqName: string) => {
    setOpenDlq(dlqName);
    setDlqLoading(true);
    setDlqMessages(null);

    api.queueMonitor
        .dlq(dlqName)
        .then(setDlqMessages)
        .catch((err) => setError(err instanceof Error ? err.message : String(err)))
        .finally(() => setDlqLoading(false));
  };

  return (
      <div>
        <div className="flex items-center justify-between gap-2 mb-6">
          <h2 className="text-2xl font-bold text-[#1a3a5c]">Queue monitor</h2>
          <button
              onClick={loadStats}
              className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium"
          >
            Refresh
          </button>
        </div>

        <p className="text-sm text-neutral-500 mb-4">
          Polling automatico ogni 10s. Replay/cancellazione messaggi via{" "}
          <a
              href="http://localhost:8161"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#4a90c4] hover:underline"
          >
            console Artemis
          </a>{" "}
          (http://localhost:8161 in dev).
        </p>

        {error && (
            <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
        )}

        {loading && !stats && (
            <div className="text-sm text-neutral-500">Caricamento…</div>
        )}

        {stats && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Object.entries(stats).map(([stage, depth]) => {
                const label = STAGE_LABELS[stage] ?? stage;
                const dlqName = DLQ_NAMES[stage];
                const danger = depth.dlq > 0;
                const warn = depth.main > 50;
                return (
                    <div
                        key={stage}
                        className={`rounded-xl border p-4 ${
                            danger
                                ? "border-red-300 bg-red-50"
                                : warn
                                    ? "border-amber-300 bg-amber-50"
                                    : "border-neutral-200 bg-white"
                        }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-semibold text-neutral-800">{label}</h3>
                        <span
                            className={`text-xs px-2 py-0.5 rounded ${
                                depth.reachable
                                    ? "bg-green-100 text-green-700"
                                    : "bg-neutral-200 text-neutral-600"
                            }`}
                        >
                    {depth.reachable ? "broker OK" : "broker offline"}
                  </span>
                      </div>
                      <div className="text-xs text-neutral-500 mb-3">{stage}</div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="rounded bg-white border border-neutral-200 p-3">
                          <div className="text-xs text-neutral-500 uppercase">In coda</div>
                          <div className="text-2xl font-bold text-[#1a3a5c]">
                            {depth.main < 0 ? "—" : depth.main}
                          </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => openDlqPanel(dlqName)}
                            disabled={depth.dlq <= 0}
                            className={`rounded p-3 text-left transition-colors ${
                                depth.dlq > 0
                                    ? "bg-red-100 border border-red-300 hover:bg-red-200"
                                    : "bg-neutral-50 border border-neutral-200 cursor-default"
                            }`}
                        >
                          <div className="text-xs text-neutral-500 uppercase">DLQ</div>
                          <div
                              className={`text-2xl font-bold ${
                                  depth.dlq > 0 ? "text-red-700" : "text-neutral-400"
                              }`}
                          >
                            {depth.dlq < 0 ? "—" : depth.dlq}
                          </div>
                        </button>
                      </div>
                    </div>
                );
              })}
            </div>
        )}

        {/* DLQ detail panel */}
        {openDlq && (
            <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4"
                onClick={() => setOpenDlq(null)}
            >
              <div
                  className="bg-white rounded-xl sm:rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between border-b border-neutral-200 px-4 sm:px-6 py-3 sm:py-4 sticky top-0 bg-white">
                  <div>
                    <h3 className="font-semibold text-neutral-800">DLQ: {openDlq}</h3>
                    <p className="text-xs text-neutral-500">
                      Preview primi 1000 messaggi. Replay/discard via console Artemis.
                    </p>
                  </div>
                  <button
                      type="button"
                      onClick={() => setOpenDlq(null)}
                      className="w-11 h-11 sm:w-auto sm:h-auto sm:px-3 sm:py-1.5 rounded-lg text-neutral-500 hover:bg-neutral-100 flex items-center justify-center"
                      aria-label="Chiudi"
                  >
                    ✕
                  </button>
                </div>
                <div className="px-4 sm:px-6 py-4 sm:py-5">
                  {dlqLoading && <div className="text-sm text-neutral-500">Caricamento…</div>}
                  {!dlqLoading && dlqMessages && dlqMessages.length === 0 && (
                      <div className="text-sm text-neutral-500">DLQ vuota.</div>
                  )}
                  {!dlqLoading && dlqMessages && dlqMessages.length > 0 && (
                      <ul className="space-y-3">
                        {dlqMessages.map((m, i) => (
                            <li
                                key={i}
                                className="rounded-lg border border-neutral-200 p-3 bg-neutral-50"
                            >
                              <div className="text-xs text-neutral-500 mb-1">
                                correlationId: <span className="font-mono">{m.correlationId ?? "—"}</span>
                              </div>
                              <pre className="text-xs text-neutral-700 whitespace-pre-wrap break-all">
                        {m.bodyPreview ?? "(no body)"}
                      </pre>
                            </li>
                        ))}
                      </ul>
                  )}
                </div>
              </div>
            </div>
        )}
      </div>
  );
}