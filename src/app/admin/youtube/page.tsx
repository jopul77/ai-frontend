/**
 * Pannello admin per il modulo YouTube/sitemap.
 *
 * <p>Server component che:</p>
 * <ol>
 *   <li>risolve il channel ID effettivo (cookie override → env var)</li>
 *   <li>fetcha il feed RSS Atom del canale (no API key)</li>
 *   <li>legge la lista di video esclusi dal sitemap (cookie editor)</li>
 *   <li>passa i dati al client component {@link YouTubeSettingsClient}
 *       che gestisce form, toggle e cookie persistence</li>
 * </ol>
 *
 * <p>L'auth e' garantita dal layout admin ({@code app/admin/layout.tsx}):
 * questa pagina sara' renderizzata solo per utenti loggati.</p>
 */

import { cookies } from "next/headers";
import { fetchYouTubeChannelVideos } from "@/lib/youtube-rss";
import {
  resolveChannelId,
  resolveExcludedVideoIds,
} from "@/lib/youtube-admin-settings";
// COOKIE_NAMES vive in youtube-admin-cookies (no next/headers) per essere
// importabile sia da server che da client component senza tirare dentro
// la API server-only.
import { COOKIE_NAMES } from "@/lib/youtube-admin-cookies";
import YouTubeSettingsClient from "@/components/admin/YouTubeSettingsClient";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "YouTube — Admin" };
// Non cacheabile a livello pagina: i cookie cambiano il channel id e i video esclusi.
export const dynamic = "force-dynamic";

export default async function AdminYouTubePage() {
  const envChannelId = process.env.YOUTUBE_CHANNEL_ID?.trim() || "";

  // Cookie override esplicito (per UI feedback "current override = ...");
  // resolveChannelId() combina override + env e ritorna l'effettivo.
  const c = await cookies();
  const currentOverride = c.get(COOKIE_NAMES.channelOverride)?.value?.trim() || "";

  const [effectiveChannelId, excludedSet] = await Promise.all([
    resolveChannelId(),
    resolveExcludedVideoIds(),
  ]);
  const videos = await fetchYouTubeChannelVideos(effectiveChannelId);

  return (
    <article className="space-y-6">
      <header className="flex items-baseline justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1a3a5c]">YouTube & Sitemap</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Preview del feed video del canale + controlli di esclusione dal sitemap.
          </p>
        </div>
        <a
          href="/sitemap.xml"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm bg-[#1a3a5c] text-white px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors"
        >
          Apri sitemap.xml ↗
        </a>
      </header>

      <YouTubeSettingsClient
        envChannelId={envChannelId}
        currentChannelOverride={currentOverride}
        initialVideos={videos}
        initialExcluded={Array.from(excludedSet)}
        // Boolean only — il valore vero del secret NON va al client per
        // non finire nell'HTML pubblico. Server-side check sufficiente per
        // mostrare/nascondere il pannello "schedule cron".
        hasRegenerateSecret={Boolean(process.env.SITEMAP_REGENERATE_SECRET?.trim())}
      />
    </article>
  );
}
