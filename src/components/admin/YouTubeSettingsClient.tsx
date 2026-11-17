"use client";

/**
 * Pannello di controllo admin per il modulo YouTube/sitemap.
 *
 * <p>Gestisce due settings via cookie (no backend changes richieste):</p>
 * <ul>
 *   <li><b>Channel ID override</b>: input testuale; salva nel cookie
 *       {@code yt_channel_id_override}. Se vuoto/cancellato, il sitemap
 *       torna a usare la env var {@code YOUTUBE_CHANNEL_ID}.</li>
 *   <li><b>Per-video toggle</b>: lista di checkbox "Includi nel sitemap"
 *       per ogni video del feed. I disabilitati sono salvati nel cookie
 *       {@code yt_excluded_videos} (CSV di videoId). Il sitemap legge
 *       il cookie e li scarta a generation time.</li>
 * </ul>
 *
 * <p><b>Limite voluto</b>: i cookie sono per-browser e per-utente. Il
 * sitemap servito a Google NON vede i cookie del browser dell'editor
 * — quindi questo pannello e' un TOOL DI PREVIEW EDITORIALE. La vera
 * pubblicazione richiede di settare {@code YOUTUBE_CHANNEL_ID} via env
 * del deploy. L'UI mostra un disclaimer esplicito.</p>
 */

import { useEffect, useState, useTransition } from "react";
import type { YouTubeVideoEntry } from "@/lib/youtube-rss";
// FIX server/client boundary: COOKIE_NAMES viene da youtube-admin-cookies
// (file safe), non da youtube-admin-settings (che importa next/headers).
import { COOKIE_NAMES } from "@/lib/youtube-admin-cookies";
import { api } from "@/lib/api";

interface YouTubeSettingsClientProps {
  envChannelId: string;
  currentChannelOverride: string;
  initialVideos: YouTubeVideoEntry[];
  initialExcluded: string[];
  /** Vero se l'env {@code SITEMAP_REGENERATE_SECRET} e' configurata
   *  (mostra/nasconde la sezione "Schedule esterno"). Non passiamo il
   *  valore vero del secret al client per non leakarlo nell'HTML. */
  hasRegenerateSecret: boolean;
}

/** Helper: setta un cookie path=/ con scadenza 1 anno. */
function setCookie(name: string, value: string) {
  const oneYear = 60 * 60 * 24 * 365;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${oneYear}; SameSite=Lax`;
}

/** Helper: elimina un cookie. */
function clearCookie(name: string) {
  document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
}

export default function YouTubeSettingsClient({
  envChannelId,
  currentChannelOverride,
  initialVideos,
  initialExcluded,
  hasRegenerateSecret,
}: YouTubeSettingsClientProps) {
  const [channelInput, setChannelInput] = useState(currentChannelOverride);
  const [excluded, setExcluded] = useState<Set<string>>(new Set(initialExcluded));
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // ─── Stato rigenerazione on-demand ───
  const [regenLoading, setRegenLoading] = useState(false);
  const [regenLastAt, setRegenLastAt] = useState<string | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);

  // ─── Stato Bing IndexNow ping ───
  const [indexNowLoading, setIndexNowLoading] = useState(false);
  const [indexNowResult, setIndexNowResult] = useState<string | null>(null);
  const [indexNowError, setIndexNowError] = useState<string | null>(null);

  async function handleIndexNowPing() {
    setIndexNowLoading(true);
    setIndexNowError(null);
    setIndexNowResult(null);
    try {
      const res = await api.seo.indexnowPingAll();
      // Backend ritorna sempre 200; se la key non e' configurata urlsSent=0
      if (res.urlsSent === 0) {
        setIndexNowError(res.message || "IndexNow non configurato sul backend");
      } else {
        setIndexNowResult(`✓ ${res.urlsSent} URL inviate a Bing/Yandex/DuckDuckGo. Indicizzazione attesa entro qualche ora.`);
      }
    } catch (e) {
      setIndexNowError(e instanceof Error ? e.message : "Errore sconosciuto");
    } finally {
      setIndexNowLoading(false);
    }
  }

  // ─── Stato pannello scheduling cron ───
  const [scheduleFreq, setScheduleFreq] = useState<"hourly" | "every6h" | "daily" | "weekly">("daily");
  const [copyToast, setCopyToast] = useState<string | null>(null);

  // Carica lo stato dell'ultima rigenerazione al mount (via HEAD)
  useEffect(() => {
    fetch("/api/sitemap/regenerate", { method: "HEAD" })
      .then((r) => {
        const ts = r.headers.get("X-Last-Regenerated-At");
        if (ts && ts !== "never") setRegenLastAt(ts);
      })
      .catch(() => { /* ignore — endpoint disponibile dopo il primo deploy */ });
  }, []);

  async function handleRegenerate() {
    setRegenLoading(true);
    setRegenError(null);
    try {
      const res = await fetch("/api/sitemap/regenerate", { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `HTTP ${res.status}`);
      }
      const data = await res.json();
      setRegenLastAt(data.regeneratedAt);
      setSavedMessage("Sitemap rigenerato — apri /sitemap.xml per verificare");
    } catch (e) {
      setRegenError(e instanceof Error ? e.message : "Errore sconosciuto");
    } finally {
      setRegenLoading(false);
    }
  }

  function copyToClipboard(text: string, label: string) {
    void navigator.clipboard.writeText(text).then(() => {
      setCopyToast(`✓ Copiato: ${label}`);
      setTimeout(() => setCopyToast(null), 2000);
    });
  }

  // Sincronizza il toast "salvato" → si auto-cancella dopo 2.5s
  useEffect(() => {
    if (!savedMessage) return;
    const t = setTimeout(() => setSavedMessage(null), 2500);
    return () => clearTimeout(t);
  }, [savedMessage]);

  const effectiveChannelId =
    (currentChannelOverride && currentChannelOverride.trim()) ||
    envChannelId ||
    "(non configurato)";

  const handleSaveChannel = () => {
    const v = channelInput.trim();
    if (v) setCookie(COOKIE_NAMES.channelOverride, v);
    else clearCookie(COOKIE_NAMES.channelOverride);
    setSavedMessage(v ? `Override impostato a ${v}` : "Override rimosso (uso env var)");
    // Forza reload della pagina per rifetchare il feed col nuovo channel ID
    startTransition(() => {
      window.location.reload();
    });
  };

  const handleResetChannel = () => {
    setChannelInput("");
    clearCookie(COOKIE_NAMES.channelOverride);
    setSavedMessage("Override rimosso (uso env var)");
    startTransition(() => {
      window.location.reload();
    });
  };

  const toggleVideo = (videoId: string) => {
    const next = new Set(excluded);
    if (next.has(videoId)) next.delete(videoId);
    else next.add(videoId);
    setExcluded(next);
    const csv = Array.from(next).join(",");
    if (csv) setCookie(COOKIE_NAMES.excludedVideos, csv);
    else clearCookie(COOKIE_NAMES.excludedVideos);
    setSavedMessage(
      next.has(videoId)
        ? "Video escluso dal sitemap"
        : "Video re-incluso nel sitemap",
    );
  };

  return (
    <div className="space-y-6">
      {/* ───────── Toast salvato ───────── */}
      {savedMessage && (
        <div className="fixed top-4 right-4 z-50 rounded-lg bg-emerald-600 text-white px-4 py-2 text-sm shadow-lg animate-fade-in">
          ✓ {savedMessage}
        </div>
      )}

      {/* ───────── Disclaimer ───────── */}
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
        <p className="font-semibold mb-1">⚠️ Tool di preview editoriale</p>
        <p>
          Le impostazioni qui sotto sono salvate <strong>nei cookie del tuo browser</strong> e
          servono per testare la sitemap localmente. <strong>Google e gli altri crawler non le
          vedono</strong> — per applicare il channel ID al sitemap pubblico, aggiorna la
          variabile d&apos;ambiente <code className="px-1 py-0.5 bg-amber-100 rounded font-mono">YOUTUBE_CHANNEL_ID</code> nel deploy.
          Per nascondere un video in produzione, invece, conviene rimuoverlo o impostarlo
          come privato direttamente su YouTube Studio.
        </p>
      </div>

      {/* ───────── Rigenerazione on-demand ───────── */}
      <section className="rounded-lg border border-emerald-200 bg-white p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-sm font-semibold text-neutral-700">
            Rigenerazione sitemap
          </h2>
          {regenLastAt && (
            <span className="text-xs text-neutral-500">
              Ultima rigenerazione:{" "}
              <time dateTime={regenLastAt} className="font-mono text-neutral-700">
                {new Date(regenLastAt).toLocaleString("it-IT", {
                  day: "2-digit", month: "2-digit", year: "numeric",
                  hour: "2-digit", minute: "2-digit",
                })}
              </time>
            </span>
          )}
        </div>
        <p className="text-xs text-neutral-600">
          Il sitemap viene rigenerato automaticamente ogni ora (cache Next.js).
          Forza una rigenerazione immediata per pubblicare subito modifiche a eventi, approfondimenti o video YouTube.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleRegenerate}
            disabled={regenLoading}
            className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {regenLoading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <circle cx="12" cy="12" r="10" opacity="0.25" />
                  <path d="M22 12a10 10 0 01-10 10" />
                </svg>
                Rigenerazione in corso…
              </>
            ) : (
              <>↻ Rigenera sitemap ora</>
            )}
          </button>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-[#4a90c4] hover:underline"
          >
            Apri /sitemap.xml ↗
          </a>
        </div>
        {regenError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
            ⚠ {regenError}
          </p>
        )}
      </section>

      {/* ───────── Bing IndexNow ping (Strada 2) ─────────
          Pinga manualmente Bing/Yandex/DuckDuckGo con TUTTI gli URL
          pubblici principali (pagine statiche + eventi + approfondimenti
          PUBLISHED). Utile per setup iniziale o re-sync dopo bulk import.
          La chiamata usa session cookie admin via /api/cms/ proxy. */}
      <section className="rounded-lg border border-sky-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-neutral-700">
          Bing IndexNow — push istantaneo URL
        </h2>
        <p className="text-xs text-neutral-600">
          Notifica Bing, Yandex e DuckDuckGo che il sito ha URL nuovi o aggiornati.
          Indicizzazione molto piu' rapida del crawl naturale (ore invece di giorni).
          Richiede {" "}
          <code className="px-1 py-0.5 bg-neutral-100 rounded font-mono">APP_INDEXNOW_KEY</code>{" "}
          configurata sul backend e il file{" "}
          <code className="px-1 py-0.5 bg-neutral-100 rounded font-mono">/{`{KEY}.txt`}</code>{" "}
          servito dal frontend (verifica ownership Microsoft).
        </p>
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={handleIndexNowPing}
            disabled={indexNowLoading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-sky-700 text-white text-sm font-semibold hover:bg-sky-800 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          >
            {indexNowLoading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <circle cx="12" cy="12" r="10" opacity="0.25" />
                  <path d="M22 12a10 10 0 01-10 10" />
                </svg>
                Invio in corso…
              </>
            ) : (
              <>📡 Pinga tutti gli URL ora</>
            )}
          </button>
          <span className="text-[11px] text-neutral-500">
            Rate limit IndexNow: 10k URL/giorno per dominio (siamo ben sotto).
          </span>
        </div>
        {indexNowResult && (
          <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded px-3 py-2">
            {indexNowResult}
          </p>
        )}
        {indexNowError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">
            ⚠ {indexNowError}
          </p>
        )}
      </section>

      {/* ───────── Channel ID override ───────── */}
      <section className="rounded-lg border border-neutral-200 bg-white p-5 space-y-3">
        <h2 className="text-sm font-semibold text-neutral-700">Channel ID</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-xs">
          <dt className="text-neutral-500">Da env var:</dt>
          <dd className="font-mono text-neutral-700">
            {envChannelId || <span className="italic text-neutral-400">non configurato</span>}
          </dd>
          <dt className="text-neutral-500">Override cookie:</dt>
          <dd className="font-mono text-neutral-700">
            {currentChannelOverride || <span className="italic text-neutral-400">nessuno</span>}
          </dd>
          <dt className="text-neutral-500">Effettivo ora:</dt>
          <dd className="font-mono text-emerald-700 font-semibold">{effectiveChannelId}</dd>
        </dl>

        <div className="flex flex-wrap gap-2 pt-2">
          <input
            type="text"
            value={channelInput}
            onChange={(e) => setChannelInput(e.target.value)}
            placeholder="UCxxxxxxxxxxxxxxxxxxxxxx"
            className="flex-1 min-w-[260px] rounded-lg border border-neutral-300 px-3 py-2 text-sm font-mono focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
          <button
            type="button"
            onClick={handleSaveChannel}
            className="bg-[#1a3a5c] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#2a5a8c] transition-colors"
          >
            Applica
          </button>
          <button
            type="button"
            onClick={handleResetChannel}
            disabled={!currentChannelOverride}
            className="border border-neutral-300 text-neutral-700 px-4 py-2 rounded-lg text-sm font-medium hover:bg-neutral-50 disabled:opacity-50 transition-colors"
          >
            Usa env var
          </button>
        </div>
        <p className="text-[11px] text-neutral-500">
          Channel ID YouTube formato <code className="font-mono">UC...</code> (24 char). Dopo Applica la pagina si ricarica per fetchare il nuovo canale.
        </p>
      </section>

      {/* ───────── Lista video ───────── */}
      <section>
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-semibold text-neutral-700">
            Video nel feed ({initialVideos.length})
          </h2>
          <span className="text-xs text-neutral-500">
            {excluded.size} escluso{excluded.size === 1 ? "" : "i"} dal sitemap
          </span>
        </div>

        {initialVideos.length === 0 ? (
          <div className="rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-500">
            {effectiveChannelId === "(non configurato)" ? (
              <>Nessun channel ID configurato. Imposta la env var <code className="font-mono">YOUTUBE_CHANNEL_ID</code> o usa l&apos;override qui sopra.</>
            ) : (
              <>Il feed RSS di <code className="font-mono">{effectiveChannelId}</code> non ha ritornato video (canale vuoto, ID errato, o YouTube irraggiungibile).</>
            )}
          </div>
        ) : (
          <ul className="space-y-2">
            {initialVideos.map((v) => {
              const isExcluded = excluded.has(v.videoId);
              return (
                <li
                  key={v.videoId}
                  className={`flex gap-3 items-start rounded-lg border p-3 transition-colors ${
                    isExcluded ? "border-neutral-200 bg-neutral-50 opacity-60" : "border-neutral-200 bg-white"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={v.thumbnailUrl}
                    alt={v.title}
                    className="w-32 sm:w-40 aspect-video object-cover rounded-md flex-shrink-0 border border-neutral-200"
                    loading="lazy"
                  />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm text-neutral-800 line-clamp-2">
                      {v.title}
                    </h3>
                    <p className="text-[11px] text-neutral-500 mt-0.5">
                      {v.publishedAt
                        ? new Date(v.publishedAt).toLocaleDateString("it-IT", {
                            day: "numeric",
                            month: "long",
                            year: "numeric",
                          })
                        : "Data sconosciuta"}
                      <span className="mx-1.5">•</span>
                      <code className="font-mono">{v.videoId}</code>
                    </p>
                    {v.description && (
                      <p className="mt-1 text-xs text-neutral-600 line-clamp-2">
                        {v.description}
                      </p>
                    )}
                    <div className="mt-2 flex gap-3 text-xs">
                      <a
                        href={`/video/${v.videoId}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[#4a90c4] hover:underline"
                      >
                        ↗ Landing sul sito
                      </a>
                      <a
                        href={v.watchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-red-600 hover:underline"
                      >
                        ▶ YouTube
                      </a>
                    </div>
                  </div>
                  <div className="flex-shrink-0 self-center">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={!isExcluded}
                        onChange={() => toggleVideo(v.videoId)}
                        className="rounded border-neutral-300 focus:ring-2 focus:ring-[#4a90c4]"
                      />
                      <span className="text-neutral-600">
                        {isExcluded ? "Escluso" : "In sitemap"}
                      </span>
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* ───────── Schedule esterno (cron) ───────── */}
      <section className="rounded-lg border border-neutral-200 bg-white p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-neutral-700">
            Schedule rigenerazione automatica
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            Next.js non ha un cron built-in: per rigenerare il sitemap a intervalli
            regolari serve uno scheduler esterno che chiami l&apos;endpoint qui sotto.
            Tre opzioni comuni — scegli quella che ti torna piu&apos; comoda.
          </p>
        </div>

        {!hasRegenerateSecret ? (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-2">
            <p className="font-semibold">⚠️ Secret non configurato</p>
            <p>
              Per consentire ai cron esterni (senza login admin) di rigenerare il sitemap, devi:
            </p>
            <ol className="list-decimal list-inside space-y-1">
              <li>
                Genera un secret random (32+ char):{" "}
                <code className="px-1 py-0.5 bg-amber-100 rounded font-mono">openssl rand -hex 32</code>
              </li>
              <li>
                Aggiungilo al <code className="px-1 py-0.5 bg-amber-100 rounded font-mono">.env</code> del deploy:{" "}
                <code className="px-1 py-0.5 bg-amber-100 rounded font-mono">SITEMAP_REGENERATE_SECRET=&lt;valore&gt;</code>
              </li>
              <li>Redeploy / restart del container Next.js</li>
              <li>Ricarica questa pagina — vedrai le istruzioni complete sotto</li>
            </ol>
            <p className="pt-1 italic">
              Senza secret, l&apos;unica rigenerazione possibile e&apos; via il bottone qui sopra (richiede login admin).
            </p>
          </div>
        ) : (
          <>
            {/* Selettore frequenza */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs text-neutral-600 font-medium">Frequenza:</label>
              <div className="inline-flex rounded-lg border border-neutral-300 overflow-hidden">
                {([
                  { value: "hourly",  label: "Ogni ora",   cron: "0 * * * *" },
                  { value: "every6h", label: "Ogni 6h",    cron: "0 */6 * * *" },
                  { value: "daily",   label: "Giornaliero", cron: "0 3 * * *" },
                  { value: "weekly",  label: "Settimanale", cron: "0 3 * * 0" },
                ] as const).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setScheduleFreq(opt.value)}
                    className={`px-3 py-1.5 text-xs font-medium border-r border-neutral-300 last:border-r-0 transition-colors ${
                      scheduleFreq === opt.value
                        ? "bg-[#1a3a5c] text-white"
                        : "bg-white text-neutral-700 hover:bg-neutral-50"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {(() => {
              const cronExpr = {
                hourly:  "0 * * * *",
                every6h: "0 */6 * * *",
                daily:   "0 3 * * *",
                weekly:  "0 3 * * 0",
              }[scheduleFreq];
              const friendly = {
                hourly:  "Ogni ora al minuto 0 (00:00, 01:00, ...)",
                every6h: "Ogni 6 ore (03:00, 09:00, 15:00, 21:00)",
                daily:   "Tutti i giorni alle 03:00",
                weekly:  "Ogni domenica alle 03:00",
              }[scheduleFreq];
              const url = `https://<TUO-DOMINIO>/api/sitemap/regenerate?secret=<YOUR_SECRET>`;
              const curlCmd = `curl -fsS -X POST "${url}"`;
              const cronLine = `${cronExpr} ${curlCmd}`;
              const dockerComposeSidecar = `# docker-compose.yml — aggiungi questo service accanto al frontend
sitemap-cron:
  image: alpine:3.19
  restart: unless-stopped
  depends_on: [frontend]
  command: >
    sh -c "apk add --no-cache curl tzdata &&
           echo '${cronExpr} curl -fsS -X POST \"http://frontend:3000/api/sitemap/regenerate?secret=$$SECRET\"' > /etc/crontabs/root &&
           crond -f -l 2"
  environment:
    SECRET: \${SITEMAP_REGENERATE_SECRET}
    TZ: Europe/Rome`;

              return (
                <div className="space-y-3">
                  <p className="text-xs text-neutral-600">
                    Cron expression: <code className="px-1.5 py-0.5 bg-neutral-100 rounded font-mono">{cronExpr}</code>
                    <span className="text-neutral-400"> — {friendly}</span>
                  </p>

                  {/* Opzione 1: cron-job.org */}
                  <details className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs" open>
                    <summary className="cursor-pointer font-semibold text-neutral-700">
                      🌐 Opzione 1 — cron-job.org (gratis, no server)
                    </summary>
                    <ol className="list-decimal list-inside mt-2 space-y-1 text-neutral-600">
                      <li>Vai su <a href="https://cron-job.org" target="_blank" rel="noopener noreferrer" className="text-[#4a90c4] hover:underline">cron-job.org</a> → registrati gratis</li>
                      <li>Crea un nuovo job con:</li>
                    </ol>
                    <div className="mt-2 flex items-stretch gap-2">
                      <input
                        type="text"
                        readOnly
                        value={url}
                        className="flex-1 rounded border border-neutral-300 px-2 py-1.5 text-xs font-mono bg-white"
                        onClick={(e) => (e.currentTarget as HTMLInputElement).select()}
                      />
                      <button
                        type="button"
                        onClick={() => copyToClipboard(url, "URL")}
                        className="bg-[#1a3a5c] text-white px-3 py-1.5 rounded text-xs font-medium hover:bg-[#2a5a8c]"
                      >
                        Copia URL
                      </button>
                    </div>
                    <p className="mt-2 text-neutral-600">
                      Schedule: <code className="font-mono">{cronExpr}</code>, Method: <code className="font-mono">GET</code> o <code className="font-mono">POST</code>, sostituisci <code className="font-mono">&lt;YOUR_SECRET&gt;</code> col valore di <code className="font-mono">SITEMAP_REGENERATE_SECRET</code>.
                    </p>
                  </details>

                  {/* Opzione 2: crontab Linux */}
                  <details className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-neutral-700">
                      🖥 Opzione 2 — crontab su server Linux/Mac
                    </summary>
                    <p className="mt-2 text-neutral-600">
                      Esegui <code className="font-mono">crontab -e</code> e aggiungi questa riga:
                    </p>
                    <div className="mt-2 flex items-stretch gap-2">
                      <pre className="flex-1 rounded border border-neutral-300 px-2 py-1.5 text-[11px] font-mono bg-white overflow-x-auto whitespace-nowrap">{cronLine}</pre>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(cronLine, "riga crontab")}
                        className="bg-[#1a3a5c] text-white px-3 py-1.5 rounded text-xs font-medium hover:bg-[#2a5a8c] flex-shrink-0"
                      >
                        Copia
                      </button>
                    </div>
                  </details>

                  {/* Opzione 3: docker-compose sidecar */}
                  <details className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 text-xs">
                    <summary className="cursor-pointer font-semibold text-neutral-700">
                      🐳 Opzione 3 — docker-compose sidecar (self-hosted)
                    </summary>
                    <p className="mt-2 text-neutral-600">
                      Aggiungi al tuo <code className="font-mono">docker-compose.yml</code> un service Alpine con cron:
                    </p>
                    <div className="mt-2 flex items-stretch gap-2">
                      <pre className="flex-1 rounded border border-neutral-300 px-2 py-1.5 text-[11px] font-mono bg-white overflow-x-auto">{dockerComposeSidecar}</pre>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(dockerComposeSidecar, "snippet docker-compose")}
                        className="bg-[#1a3a5c] text-white px-3 py-1.5 rounded text-xs font-medium hover:bg-[#2a5a8c] flex-shrink-0 self-start"
                      >
                        Copia
                      </button>
                    </div>
                    <p className="mt-2 text-neutral-600">
                      Il container <code className="font-mono">frontend</code> deve essere accessibile sulla
                      stessa rete docker — sostituisci <code className="font-mono">frontend:3000</code> col nome del tuo service.
                    </p>
                  </details>

                  {copyToast && (
                    <div className="fixed bottom-4 right-4 z-50 rounded-lg bg-[#1a3a5c] text-white px-4 py-2 text-xs shadow-lg">
                      {copyToast}
                    </div>
                  )}
                </div>
              );
            })()}
          </>
        )}
      </section>

      {/* ───────── Link al sitemap pubblico ───────── */}
      <section className="rounded-lg border border-neutral-200 bg-neutral-50 p-4 text-xs text-neutral-600 space-y-1">
        <p>
          <strong>Verifica:</strong>{" "}
          <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-[#4a90c4] hover:underline">
            apri /sitemap.xml
          </a>
          {" "}per vedere il sitemap effettivo che riceveresti come admin con queste settings attive.
        </p>
        <p>
          <strong>Robots:</strong>{" "}
          <a href="/robots.txt" target="_blank" rel="noopener noreferrer" className="text-[#4a90c4] hover:underline">
            apri /robots.txt
          </a>
          {" "}per controllare che il sitemap sia annunciato ai crawler.
        </p>
      </section>
    </div>
  );
}
