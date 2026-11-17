/**
 * Settings "leggeri" per il modulo YouTube admin — persisti via cookie
 * server-readable per non richiedere nuove tabelle nel backend.
 *
 * <p>Pattern: l'admin pagina {@code /admin/youtube} permette di
 * sovrascrivere il channel ID (configurato in env come default) e di
 * marcare singoli video come "esclusi dal sitemap". Le scelte sono
 * salvate in cookie firmati lato client (no auth necessario perche'
 * l'admin e' gia' protetto dal middleware Next-Auth):</p>
 *
 * <ul>
 *   <li>{@code yt_channel_id_override} — channel ID alternativo (se
 *       vuoto/assente, il sitemap usa {@code process.env.YOUTUBE_CHANNEL_ID})</li>
 *   <li>{@code yt_excluded_videos} — CSV di video ID da escludere dal
 *       sitemap (utile se un video e' temporaneamente unlisted o se
 *       l'editore non vuole spingerlo via SEO)</li>
 * </ul>
 *
 * <p>Cookie httpOnly=false e SameSite=Lax cosi' il sitemap (route handler
 * server) puo' leggerli sul server e il pannello admin (componente client)
 * puo' scriverli via document.cookie.</p>
 *
 * <p>Limitazione voluta: cookies sono per-browser, NON globali. La
 * preview che l'admin vede corrisponde a quello che il SUO sitemap
 * riceverebbe; per replicare lo stato "in produzione" Google deve
 * vedere lo stesso cookie — cosa che non succede. Quindi questo e' un
 * tool di EDITORIAL PREVIEW, non di pubblicazione globale. Per la
 * pubblicazione effettiva, le modifiche vanno fatte sul env del deploy.
 * Il pannello mostra un avviso esplicito a riguardo.</p>
 */

// IMPORTANTE: questo modulo e' SERVER-ONLY perche' importa next/headers.
// Le costanti dei nomi cookie (condivise con il client component) vivono
// in {@code lib/youtube-admin-cookies.ts} — separazione necessaria per
// non triggerare l'errore Next.js "You're importing a component that
// needs next/headers" quando il client component fa
// {@code document.cookie = `${COOKIE_NAMES.X}=...`}.
import { cookies } from "next/headers";
import { COOKIE_NAMES } from "./youtube-admin-cookies";

const COOKIE_CHANNEL_OVERRIDE = COOKIE_NAMES.channelOverride;
const COOKIE_EXCLUDED_VIDEOS = COOKIE_NAMES.excludedVideos;

/**
 * Risolve il channel ID effettivo, in ordine di priorita':
 *   1. Cookie override (per preview admin)
 *   2. Env var YOUTUBE_CHANNEL_ID (default deploy-wide)
 *   3. Stringa vuota (sezione video saltata)
 */
export async function resolveChannelId(): Promise<string> {
  try {
    const c = await cookies();
    const override = c.get(COOKIE_CHANNEL_OVERRIDE)?.value?.trim();
    if (override) return override;
  } catch {
    // cookies() puo' lanciare in contesti senza request scope
    // (es. metadata API): in quel caso usiamo l'env e basta.
  }
  return process.env.YOUTUBE_CHANNEL_ID?.trim() || "";
}

/** Restituisce il set dei video ID esclusi dal sitemap via cookie editor. */
export async function resolveExcludedVideoIds(): Promise<Set<string>> {
  try {
    const c = await cookies();
    const raw = c.get(COOKIE_EXCLUDED_VIDEOS)?.value || "";
    return new Set(
      raw.split(",").map((s) => s.trim()).filter((s) => /^[\w-]{11}$/.test(s)),
    );
  } catch {
    return new Set();
  }
}

// COOKIE_NAMES e' definito in ./youtube-admin-cookies (file safe per
// import lato client). Re-export rimosso da qui per evitare che un
// import del client component "trascini dentro" next/headers.
