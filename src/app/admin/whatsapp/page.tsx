"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import {
  api,
  whatsAppAckLabel,
  type WhatsAppHealthDto,
  type WhatsAppProcessedUrlDto,
} from "@/lib/api";

/* ══════════════════════════════════════════════════════════════════════════
 *  Spunte WhatsApp (⏱ / ✓ / ✓✓ / ✓✓ blu)
 * ══════════════════════════════════════════════════════════════════════════ */

function AckTicks({ ack, size = "md" }: { ack: number | null | undefined; size?: "sm" | "md" }) {
  const cls = size === "sm" ? "h-3 w-3" : "h-4 w-4";
  if (ack == null || ack < 1) {
    return (
      <span className="inline-flex items-center text-neutral-400" title="In attesa di invio">
        <svg xmlns="http://www.w3.org/2000/svg" className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <circle cx="12" cy="12" r="9" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 7v5l3 2" />
        </svg>
      </span>
    );
  }
  const color = ack >= 3 ? "text-sky-500" : "text-neutral-400";
  const title = whatsAppAckLabel(ack);
  if (ack === 1) {
    return (
      <span className={`inline-flex ${color}`} title={title}>
        <svg xmlns="http://www.w3.org/2000/svg" className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </span>
    );
  }
  return (
    <span className={`inline-flex ${color}`} title={title}>
      <svg xmlns="http://www.w3.org/2000/svg" className={cls} viewBox="0 0 20 14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 8.5 L5 12.5 L13 2.5" />
        <path d="M7 8.5 L11 12.5 L19 2.5" />
      </svg>
    </span>
  );
}

/* ══════════════════════════════════════════════════════════════════════════
 *  Normalizzazione DTO (flat vs nested)
 * ══════════════════════════════════════════════════════════════════════════ */

interface NormalizedRow {
  id: number | string;
  url: string;
  senderName: string;
  /** WA-IMP5: picture persistita all'inbound (no piu' lookup lazy). */
  senderPictureUrl: string | null;
  chatId: string | null;
  messageId: string | null;
  createdAt: number | null;
  approfondimento: {
    id: number | null;
    slug: string | null;
    titolo: string | null;
    status: string | null;
  };
  reply: {
    messageId: string | null;
    ack: number | null;
    sentAt: number | null;
    deliveredAt: number | null;
    readAt: number | null;
    error: string | null;
  };
}

function toEpochMs(v: string | number | null | undefined): number | null {
  if (v == null) return null;
  if (typeof v === "number") return v < 1e12 ? v * 1000 : v;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
}

function normalize(dto: WhatsAppProcessedUrlDto, idx: number): NormalizedRow {
  const appr = dto.approfondimento ?? {};
  const reply = dto.reply ?? {};
  return {
    id: dto.id ?? idx,
    url: dto.url ?? "",
    senderName: dto.senderName?.trim() || dto.chatId?.replace(/@.+$/, "") || "Sconosciuto",
    /** WA-IMP5: picture persistita all'inbound (no lookup lazy). */
    senderPictureUrl: dto.senderPictureUrl ?? null,
    chatId: dto.chatId ?? null,
    messageId: dto.messageId ?? null,
    createdAt: toEpochMs(dto.createdAt ?? dto.processedAt ?? null),
    approfondimento: {
      id: dto.approfondimentoId ?? appr.id ?? null,
      slug: dto.approfondimentoSlug ?? appr.slug ?? null,
      titolo: dto.approfondimentoTitolo ?? appr.titolo ?? null,
      status: dto.approfondimentoStatus ?? appr.status ?? null,
    },
    reply: {
      messageId: dto.replyMessageId ?? reply.messageId ?? null,
      ack: dto.replyAck ?? reply.ack ?? null,
      sentAt: toEpochMs(dto.replySentAt ?? reply.sentAt ?? null),
      deliveredAt: toEpochMs(dto.replyDeliveredAt ?? reply.deliveredAt ?? null),
      readAt: toEpochMs(dto.replyReadAt ?? reply.readAt ?? null),
      error: dto.replyError ?? reply.error ?? null,
    },
  };
}

function formatDateTime(ms: number | null): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleString("it-IT", {
      day: "2-digit", month: "2-digit", year: "2-digit",
      hour: "2-digit", minute: "2-digit",
    });
  } catch { return "—"; }
}

function statusBadge(status: string | null): { label: string; cls: string } {
  const s = (status || "").toUpperCase();
  if (s === "PUBLISHED" || s === "PUBBLICATO")   return { label: "Pubblicato", cls: "bg-green-100 text-green-800" };
  if (s === "PROPOSED" || s === "PROPOSTO")      return { label: "Proposto", cls: "bg-amber-100 text-amber-800" };
  if (s === "DRAFT" || s === "BOZZA")            return { label: "Bozza", cls: "bg-neutral-100 text-neutral-700" };
  if (s === "REJECTED" || s === "RIFIUTATO")     return { label: "Rifiutato", cls: "bg-red-100 text-red-800" };
  if (!s) return { label: "—", cls: "bg-neutral-100 text-neutral-500" };
  return { label: status || "—", cls: "bg-neutral-100 text-neutral-700" };
}

/* ══════════════════════════════════════════════════════════════════════════
 *  Pagina
 * ══════════════════════════════════════════════════════════════════════════ */

export default function AdminWhatsAppPage() {
  const [health, setHealth] = useState<WhatsAppHealthDto | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);
  const [healthError, setHealthError] = useState<string | null>(null);

  const [rows, setRows] = useState<WhatsAppProcessedUrlDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [endpointAvailable, setEndpointAvailable] = useState(true);

  const [filter, setFilter] = useState<"all" | "sent" | "delivered" | "read" | "pending" | "failed">("all");

  const checkHealth = useCallback(() => {
    setHealthLoading(true);
    setHealthError(null);
    api.whatsapp
      .healthCheck()
      .then(setHealth)
      .catch((err) => setHealthError(err instanceof Error ? err.message : String(err)))
      .finally(() => setHealthLoading(false));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api.whatsapp
      .listProcessedUrls({ size: 200 })
      .then((res) => {
        const items: WhatsAppProcessedUrlDto[] = Array.isArray(res) ? res : res.items ?? [];
        setRows(items);
        if (!Array.isArray(res) && res.totalItems === 0 && res.totalPages === 0 && res.page === 0 && res.pageSize === 0) {
          setEndpointAvailable(false);
        } else {
          setEndpointAvailable(true);
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { checkHealth(); load(); }, [checkHealth, load]);

  const normalized = useMemo(() => rows.map(normalize).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)), [rows]);

  const stats = useMemo(() => ({
    total: normalized.length,
    sent: normalized.filter((r) => (r.reply.ack ?? 0) >= 1).length,
    delivered: normalized.filter((r) => (r.reply.ack ?? 0) >= 2).length,
    read: normalized.filter((r) => (r.reply.ack ?? 0) >= 3).length,
    failed: normalized.filter((r) => r.reply.error).length,
  }), [normalized]);

  const filtered = useMemo(() => {
    switch (filter) {
      case "sent":      return normalized.filter((r) => (r.reply.ack ?? 0) === 1);
      case "delivered": return normalized.filter((r) => (r.reply.ack ?? 0) === 2);
      case "read":      return normalized.filter((r) => (r.reply.ack ?? 0) >= 3);
      case "pending":   return normalized.filter((r) => (r.reply.ack ?? 0) === 0 && !r.reply.error);
      case "failed":    return normalized.filter((r) => r.reply.error);
      default:          return normalized;
    }
  }, [normalized, filter]);

  const isConnected = health?.status === "ok" || health?.status === "connected" || health?.status === "UP";

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-[#1a3a5c]">WhatsApp</h2>
          <p className="text-sm text-neutral-500 mt-0.5">
            Link ricevuti, approfondimenti creati e notifiche di risposta inviate dal bot.
          </p>
        </div>
        <button
          onClick={() => { checkHealth(); load(); }}
          disabled={healthLoading || loading}
          className="inline-flex items-center gap-2 bg-white border border-neutral-200 text-neutral-700 px-4 py-2 rounded-lg hover:bg-neutral-50 transition-colors text-sm font-medium disabled:opacity-50"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 ${(healthLoading || loading) ? "animate-spin" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Aggiorna
        </button>
      </div>

      {healthError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{healthError}</div>
      )}

      {/* Status / stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${isConnected ? "bg-green-500" : "bg-neutral-400"}`}>
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-neutral-800">Webhook WhatsApp</h3>
              <p className={`text-xs font-medium ${isConnected ? "text-green-600" : "text-neutral-500"}`}>
                {healthLoading ? "Verifica in corso…" : isConnected ? "Connesso" : "Non disponibile"}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-5 lg:col-span-2">
          <h3 className="text-sm font-semibold text-neutral-800 mb-3">Riepilogo notifiche</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 text-xs">
            <StatCell label="Totali"      value={stats.total}     color="text-neutral-800" onClick={() => setFilter("all")}       active={filter === "all"} />
            <StatCell label="Inviate"     value={stats.sent}      color="text-neutral-600" onClick={() => setFilter("sent")}      active={filter === "sent"} />
            <StatCell label="Consegnate"  value={stats.delivered} color="text-neutral-600" onClick={() => setFilter("delivered")} active={filter === "delivered"} />
            <StatCell label="Lette"       value={stats.read}      color="text-sky-600"     onClick={() => setFilter("read")}      active={filter === "read"} />
            <StatCell label="Errori"      value={stats.failed}    color="text-red-600"     onClick={() => setFilter("failed")}    active={filter === "failed"} />
          </div>
        </div>
      </div>

      {/* Lista */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-200 bg-neutral-50">
          <h3 className="text-sm font-semibold text-neutral-800">
            Link ricevuti ({filtered.length}{filter !== "all" ? ` / ${normalized.length}` : ""})
          </h3>
          {filter !== "all" && (
            <button onClick={() => setFilter("all")} className="text-xs text-[#4a90c4] hover:underline">
              rimuovi filtro
            </button>
          )}
        </div>

        {error && (
          <div className="px-5 py-4 text-sm text-red-700 bg-red-50 border-b border-red-200">{error}</div>
        )}

        {!endpointAvailable && !error && !loading && (
          <div className="px-5 py-4 text-sm text-amber-800 bg-amber-50 border-b border-amber-200">
            ℹ️ L&apos;endpoint <code className="font-mono text-xs">GET /api/admin/whatsapp/processed-urls</code> non è
            raggiungibile o non ha ancora restituito dati. Verifica che il backend sia attivo e che la pipeline WhatsApp
            (coda + WAHA) abbia processato almeno un messaggio: la sezione si popola con mittente, approfondimento creato
            e stato delle spunte di consegna/lettura.
          </div>
        )}

        {filtered.length === 0 && !loading && !error && endpointAvailable && (
          <div className="px-5 py-10 text-center text-sm text-neutral-500">
            Nessun link ricevuto {filter !== "all" ? "con questo filtro" : ""}.
          </div>
        )}

        <ul className="divide-y divide-neutral-100">
          {filtered.map((row) => <Row key={String(row.id)} row={row} />)}
        </ul>
      </div>

      {/* Legenda spunte */}
      <div className="mt-6 bg-white rounded-xl border border-neutral-200 p-5">
        <h3 className="text-sm font-semibold text-neutral-800 mb-3">Legenda stato notifica</h3>
        <div className="grid sm:grid-cols-4 gap-3 text-xs">
          <LegendItem ack={0} label="In attesa" description="Notifica non ancora inviata al server WhatsApp." />
          <LegendItem ack={1} label="Inviata" description="Il server WhatsApp ha ricevuto il messaggio." />
          <LegendItem ack={2} label="Consegnata" description="Il messaggio è arrivato al dispositivo del destinatario." />
          <LegendItem ack={3} label="Letta" description="Il destinatario ha aperto il messaggio." />
        </div>
      </div>
    </div>
  );
}


/* ══════════════════════════════════════════════════════════════════════════
 *  ChatAvatar (Q-FIX2): foto profilo / logo gruppo via WAHA
 *  Con log di debug!
 * ══════════════════════════════════════════════════════════════════════════ */

const AVATAR_CACHE = new Map<string, string | null>();

function ChatAvatar({
                      chatId,
                      senderName,
                      persistedPictureUrl,
                    }: {
  chatId: string | null;
  senderName: string;
  persistedPictureUrl?: string | null;
}) {
  const [url, setUrl] = useState<string | null>(() => {
    if (persistedPictureUrl && persistedPictureUrl.length > 0) return persistedPictureUrl;
    return chatId && AVATAR_CACHE.has(chatId) ? AVATAR_CACHE.get(chatId)! : null;
  });
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    console.log(`[Avatar Debug] Inizializzazione per: ${senderName} (${chatId})`, { persistedPictureUrl, cached: AVATAR_CACHE.get(chatId || "") });

    if (persistedPictureUrl && persistedPictureUrl.length > 0) {
      setUrl(persistedPictureUrl);
      return;
    }
    if (!chatId) return;
    if (AVATAR_CACHE.has(chatId)) {
      setUrl(AVATAR_CACHE.get(chatId)!);
      return;
    }
    let cancelled = false;

    console.log(`[Avatar Debug] Fetching da WAHA per: ${chatId}...`);
    api.whatsappAvatar
        .fetch(chatId)
        .then((res) => {
          if (cancelled) return;
          const fetched = res?.url && res.url.length > 0 ? res.url : null;
          console.log(`[Avatar Debug] Risposta per ${chatId}:`, fetched);
          AVATAR_CACHE.set(chatId, fetched);
          setUrl(fetched);
        })
        .catch((err) => {
          if (cancelled) return;
          console.error(`[Avatar Debug] Errore fetch per ${chatId}:`, err);
          AVATAR_CACHE.set(chatId, null);
          setUrl(null);
        });
    return () => {
      cancelled = true;
    };
  }, [chatId, persistedPictureUrl, senderName]);

  const initial = senderName ? senderName.charAt(0).toUpperCase() : "?";

  console.log(`[Avatar Debug] RENDER per ${senderName}: url=${url}, loadError=${loadError}`);

  if (url && !loadError) {
    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
            src={url}
            alt={senderName}
            loading="lazy"
            onError={() => {
              console.warn(`[Avatar Debug] Immagine non caricabile (404/CORS) per ${senderName}: ${url}`);
              setLoadError(true);
            }}
            className="w-10 h-10 rounded-full object-cover bg-neutral-200 flex-shrink-0"
        />
    );
  }

  return (
      <div
          title={chatId ?? undefined}
          className="w-10 h-10 rounded-full bg-gradient-to-br from-green-500 to-green-700 text-white flex items-center justify-center font-bold text-sm flex-shrink-0"
      >
        {initial}
      </div>
  );
}
/* ══════════════════════════════════════════════════════════════════════════
 *  Row
 * ══════════════════════════════════════════════════════════════════════════ */

function Row({ row }: { row: NormalizedRow }) {
  const { label, cls } = statusBadge(row.approfondimento.status);
  // Preferisci lo slug (così l'URL combacia con quello inviato via WhatsApp
  // dal bot, che usa lo slug). La route /admin/approfondimenti/[id]/edit
  // accetta entrambi: slug o id numerico.
  const adminKey = row.approfondimento.slug || row.approfondimento.id;
  const adminUrl = adminKey ? `/admin/approfondimenti/${adminKey}/edit` : null;

  return (
    <li className="px-3 sm:px-5 py-3 sm:py-4 hover:bg-neutral-50 transition-colors">
      <div className="flex items-start gap-2 sm:gap-3">
        {/* Q-FIX2: avatar reale dalla chat WhatsApp (logo gruppo o foto profilo
            individuale via WAHA), con fallback alle iniziali del senderName. */}
        <ChatAvatar
          chatId={row.chatId}
          senderName={row.senderName}
          persistedPictureUrl={row.senderPictureUrl}
        />


        <div className="flex-1 min-w-0 space-y-2">
          {/* Header: mittente + orario (orario wrappa sotto su mobile) */}
          <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-semibold text-sm text-neutral-800 truncate">{row.senderName}</span>
              {row.chatId && (
                <span className="hidden sm:inline text-[10px] text-neutral-400 font-mono truncate" title={row.chatId}>
                  {row.chatId.replace(/@.+$/, "")}
                </span>
              )}
            </div>
            <span className="text-[11px] text-neutral-400 flex-shrink-0">{formatDateTime(row.createdAt)}</span>
          </div>

          {/* URL inviato */}
          {row.url && (
            <div className="flex items-start gap-2 text-sm">
              <span className="text-neutral-400 flex-shrink-0 mt-0.5">🔗</span>
              <a
                href={row.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#4a90c4] hover:underline break-all"
              >
                {row.url}
              </a>
            </div>
          )}

          {/* Approfondimento creato */}
          {row.approfondimento.titolo && (
            <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[10px] uppercase tracking-wide font-semibold text-neutral-500">
                  Approfondimento
                </span>
                <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${cls}`}>{label}</span>
              </div>
              <div className="text-sm font-medium text-neutral-800">
                {adminUrl ? (
                  <Link href={adminUrl} className="hover:text-[#1a3a5c] hover:underline">
                    {row.approfondimento.titolo}
                  </Link>
                ) : (
                  row.approfondimento.titolo
                )}
              </div>
            </div>
          )}

          {/* Notifica di risposta */}
          {(() => {
            /*
             * Deduciamo un ack "effettivo" dalle timestamp disponibili quando
             * l'ack numerico del webhook WhatsApp non è affidabile. Due casi:
             *
             *  1) `ack == null`: webhook message.ack non ancora arrivato, ma
             *     potremmo comunque avere sentAt/messageId (bug segnalato il
             *     2026-04-19: mostravamo "Non inviata" pur avendo "Inviata:
             *     19/04/26 22:16" sotto).
             *
             *  2) `ack === -1` (FAILED) ma in realtà sono presenti timestamp di
             *     consegna/lettura. Succedeva con record storici creati prima
             *     del fix al parser WahaClient.SendTextResponse: WAHA
             *     consegnava davvero il messaggio (2xx) ma la deserializzazione
             *     Jackson falliva, così il record veniva marcato FAILED pur
             *     essendo il messaggio arrivato e letto. Se in seguito (o da
             *     un fix DB) compaiono deliveredAt/readAt, li consideriamo più
             *     autorevoli del codice FAILED — a meno che esista un
             *     `reply.error` esplicito, nel qual caso rispettiamo lo stato
             *     di errore.
             */
            const hasDeliveryEvidence =
              row.reply.readAt != null ||
              row.reply.deliveredAt != null ||
              row.reply.sentAt != null ||
              row.reply.messageId != null;
            const ackIsUnreliable =
              row.reply.ack == null ||
              (row.reply.ack < 0 && !row.reply.error && hasDeliveryEvidence);
            const effectiveAck: number | null = !ackIsUnreliable
              ? row.reply.ack!
              : row.reply.readAt != null
                ? 3
                : row.reply.deliveredAt != null
                  ? 2
                  : row.reply.sentAt != null || row.reply.messageId != null
                    ? 1
                    : null;
            return (
          <div className={`rounded-lg p-3 border ${
            row.reply.error
              ? "bg-red-50 border-red-200"
              : effectiveAck == null
                ? "bg-neutral-50 border-neutral-200"
                : "bg-green-50/60 border-green-200"
          }`}>
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[10px] uppercase tracking-wide font-semibold text-neutral-600 inline-flex items-center gap-1">
                💬 Notifica di risposta
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-neutral-700">
                <AckTicks ack={effectiveAck} />
                {effectiveAck != null ? whatsAppAckLabel(effectiveAck) : "Non inviata"}
              </span>
            </div>

            {row.reply.error ? (
              <p className="text-xs text-red-700 break-words">
                <span className="font-semibold">Errore invio:</span> {row.reply.error}
              </p>
            ) : row.reply.messageId ? (
              <div className="space-y-1">
                <p className="text-xs text-neutral-600 italic">
                  &ldquo;Ciao! Se vuoi pubblicare questo approfondimento sul sito del Centro, verifica il contenuto in{" "}
                  {adminUrl ? <span className="not-italic font-mono text-neutral-800">{adminUrl}</span> : "…"}&rdquo;
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-neutral-500">
                  {row.reply.sentAt && (
                    <span>
                      <AckIcon ack={1} /> <span className="ml-1">Inviata: {formatDateTime(row.reply.sentAt)}</span>
                    </span>
                  )}
                  {row.reply.deliveredAt && (
                    <span>
                      <AckIcon ack={2} /> <span className="ml-1">Consegnata: {formatDateTime(row.reply.deliveredAt)}</span>
                    </span>
                  )}
                  {row.reply.readAt && (
                    <span className="text-sky-600">
                      <AckIcon ack={3} /> <span className="ml-1">Letta: {formatDateTime(row.reply.readAt)}</span>
                    </span>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-neutral-500 italic">Nessuna notifica di risposta inviata.</p>
            )}
          </div>
            );
          })()}
        </div>
      </div>
    </li>
  );
}

/* inline helper per icone small inline */
function AckIcon({ ack }: { ack: number }) {
  return <span className="inline-flex align-middle"><AckTicks ack={ack} size="sm" /></span>;
}

function StatCell({
  label, value, color, onClick, active,
}: { label: string; value: number; color: string; onClick: () => void; active: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-lg p-2 transition-colors ${active ? "bg-[#4a90c4]/10 ring-1 ring-[#4a90c4]" : "hover:bg-neutral-50"}`}
    >
      <div className={`text-2xl font-bold ${color}`}>{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-neutral-500">{label}</div>
    </button>
  );
}

function LegendItem({ ack, label, description }: { ack: number; label: string; description: string }) {
  return (
    <div className="flex items-start gap-2 p-2 rounded bg-neutral-50">
      <div className="pt-0.5"><AckTicks ack={ack} /></div>
      <div>
        <div className="font-semibold text-neutral-800">{label}</div>
        <div className="text-neutral-500">{description}</div>
      </div>
    </div>
  );
}


