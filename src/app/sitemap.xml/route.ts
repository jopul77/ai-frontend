/**
 * Sitemap.xml — endpoint custom GET che aggrega:
 *   - pagine statiche (home, chi-siamo, eventi, approfondimenti, contatti)
 *   - tutti gli eventi PUBLISHED (con <video:video> per quelli con videoUrl YouTube)
 *   - tutti gli approfondimenti PUBLISHED
 *   - tutti i post / pagine custom PUBLISHED
 *   - ultimi N video del canale YouTube via feed RSS (no API key)
 *
 * <p>Formato: <a href="https://www.sitemaps.org/protocol.html">Sitemap 0.9</a>
 * + estensione <a href="https://developers.google.com/search/docs/crawling-indexing/sitemaps/video-sitemaps">Video Sitemap</a>.</p>
 *
 * <p>Usiamo un route handler custom invece dell'API Next.js
 * {@code app/sitemap.ts} perche' quest'ultima non supporta l'aggiunta del
 * namespace {@code xmlns:video} ne' i tag {@code <video:video>} richiesti
 * per il Video Sitemap.</p>
 *
 * <h3>Env vars</h3>
 * <ul>
 *   <li>{@code NEXT_PUBLIC_SITE_URL} — base canonical URL (es. {@code https://ccpascal.it}).
 *       Se assente, viene derivata dall'header Host della request (utile per
 *       il deploy dual-domain ccpascal.it + ccpascal.cloud con lo stesso build).</li>
 *   <li>{@code YOUTUBE_CHANNEL_ID} — channel ID del canale (formato
 *       {@code UCxxxxxxxxxxxxxxxxxxxxxx}). Se vuoto, la sezione video YouTube
 *       viene saltata silenziosamente — il sitemap funziona comunque coi
 *       contenuti CMS.</li>
 * </ul>
 *
 * <h3>Rev-validation</h3>
 * <p>Il sitemap e' rigenerato ogni ora ({@link revalidate}=3600). Google
 * Search Console ri-crawla il sitemap quando vede {@code lastmod} cambiare,
 * quindi 1h e' un compromesso ragionevole fra freschezza e carico backend.</p>
 */

import { api, type EventoDto, type ApprofondimentoDto, type PostDto, type PageDto, type RelatoreDto } from "@/lib/api";
import { isTemaStorico } from "@/lib/pagine-fisse";
import { fetchYouTubeChannelVideos, type YouTubeVideoEntry } from "@/lib/youtube-rss";
import { resolveChannelId, resolveExcludedVideoIds } from "@/lib/youtube-admin-settings";
import type { NextRequest } from "next/server";

export const revalidate = 3600; // 1h cache

// Pagine statiche elencate manualmente — non vengono dal CMS, sono nel
// codice. Aggiungere qui ogni nuova rotta statica top-level che vogliamo
// indicizzare. Priorita' e changefreq sono hint editoriali per Google.
const STATIC_ROUTES: Array<{ path: string; priority: number; changefreq: string }> = [
  { path: "/",                priority: 1.0, changefreq: "daily" },
  { path: "/chi-siamo",       priority: 0.7, changefreq: "monthly" },
  { path: "/eventi",          priority: 0.9, changefreq: "daily" },
  { path: "/approfondimenti", priority: 0.9, changefreq: "daily" },
  { path: "/contatti",        priority: 0.5, changefreq: "yearly" },
  { path: "/sostienici",      priority: 0.5, changefreq: "yearly" },
];

/** Pagine che esistono solo sul sito storico. */
const SOLO_STORICO = new Set(["/chi-siamo", "/sostienici"]);

export async function GET(req: NextRequest) {
  const baseUrl = resolveBaseUrl(req);
  const storico = await isTemaStorico();
  // BUG-FIX youtube-admin-settings:
  //   Channel ID e video esclusi sono risolti via cookie (preview admin)
  //   con fallback su env var. Permette all'editore di testare un altro
  //   canale o nascondere temporaneamente video dal sitemap senza tirare
  //   giu' il deploy. Vedi {@link lib/youtube-admin-settings.ts}.
  const [youtubeChannelId, excludedVideoIds] = await Promise.all([
    resolveChannelId(),
    resolveExcludedVideoIds(),
  ]);

  // Aggreghiamo in parallelo — i fetch sono indipendenti, niente bisogno di sequenziale.
  // SEO-FIX: aggiunti relatori (/eventi/relatore/[slug]) e autori
  // (/approfondimenti/autore/[slug]). Entrambe le pagine sono SSR + ricche
  // di contenuto (intro paragraph, topics AI, lista articoli/eventi),
  // ottimizzate per query "[Nome Relatore] Reggio Emilia" e
  // "[Nome Autore] Centro Pascal". Vanno indicizzate.
  // Le list API ritornano direttamente array (no pagination), quindi
  // niente safeListAll qui — il dataset autori/relatori e' &lt; 200 entry.
  const [eventi, approfondimenti, posts, pages, relatori, autori, youtubeVideosRaw] = await Promise.all([
    safeListAll<EventoDto>((page, size) =>
      api.eventi.list({ page, size, filter: "all" }).catch(() => null)),
    safeListAll<ApprofondimentoDto>((page, size) =>
      api.approfondimenti.list({ page, size }).catch(() => null)),
    safeListAll<PostDto>((page, size) =>
      api.posts.list({ page, size }).catch(() => null)),
    safeListAll<PageDto>((page, size) =>
      api.pages.list({ page, size }).catch(() => null)),
    api.relatori.list().catch(() => [] as RelatoreDto[]),
    api.autori.list().catch(() => [] as Array<{ nome: string; slug: string; articleCount: number }>),
    fetchYouTubeChannelVideos(youtubeChannelId).catch(() => [] as YouTubeVideoEntry[]),
  ]);

  const youtubeVideos = youtubeVideosRaw.filter((v) => !excludedVideoIds.has(v.videoId));

  const xml = buildSitemapXml({
    baseUrl,
    staticRoutes: storico ? STATIC_ROUTES : STATIC_ROUTES.filter((r) => !SOLO_STORICO.has(r.path)),
    eventi,
    approfondimenti,
    posts,
    pages,
    relatori,
    autori,
    youtubeVideos,
  });

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // Cache di edge/CDN: 1h con stale-while-revalidate per 24h. Cosi'
      // Google riceve sempre una risposta veloce ma il contenuto si
      // aggiorna in background.
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}

/**
 * Determina la base URL canonica.
 *   1. Variabile NEXT_PUBLIC_SITE_URL se settata (deploy con dominio fisso)
 *   2. Altrimenti header Host della request (deploy dual-domain: stesso
 *      build serve sia ccpascal.it che ccpascal.cloud — il sitemap usa
 *      il dominio sul quale e' stato chiamato)
 *   3. Fallback hard-coded "https://ccpascal.it"
 */
function resolveBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${protocol}://${host}`;
  return "https://ccpascal.it";
}

/**
 * Helper paginazione: chiama list({page, size}) finche' la pagina e' piena
 * o finche' totalPages e' stato superato. Cap a 50 pagine (5000 item a
 * size=100) per evitare loop infiniti in caso di backend in stato strano.
 */
async function safeListAll<T>(
  fetcher: (page: number, size: number) => Promise<{ items: T[]; totalPages?: number } | null>,
): Promise<T[]> {
  const PAGE_SIZE = 100;
  const MAX_PAGES = 50;
  const all: T[] = [];
  let page = 0;
  while (page < MAX_PAGES) {
    let res: { items: T[]; totalPages?: number } | null = null;
    try {
      res = await fetcher(page, PAGE_SIZE);
    } catch {
      res = null;
    }
    if (!res || !res.items || res.items.length === 0) break;
    all.push(...res.items);
    if (res.items.length < PAGE_SIZE) break;
    if (res.totalPages != null && page + 1 >= res.totalPages) break;
    page++;
  }
  return all;
}

/** Costruisce l'XML del sitemap. Tutte le sezioni sono opzionali. */
function buildSitemapXml(input: {
  baseUrl: string;
  staticRoutes: typeof STATIC_ROUTES;
  eventi: EventoDto[];
  approfondimenti: ApprofondimentoDto[];
  posts: PostDto[];
  pages: PageDto[];
  relatori: RelatoreDto[];
  autori: Array<{ nome: string; slug: string; articleCount: number }>;
  youtubeVideos: YouTubeVideoEntry[];
}): string {
  const { baseUrl, staticRoutes, eventi, approfondimenti, posts, pages, relatori, autori, youtubeVideos } = input;
  const lines: string[] = [];
  lines.push(`<?xml version="1.0" encoding="UTF-8"?>`);
  lines.push(`<urlset`);
  lines.push(`  xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"`);
  lines.push(`  xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"`);
  lines.push(`  xmlns:xhtml="http://www.w3.org/1999/xhtml"`);
  lines.push(`>`);

  // 1) Pagine statiche
  for (const r of staticRoutes) {
    lines.push(
      urlEntry({
        loc: `${baseUrl}${r.path}`,
        priority: r.priority,
        changefreq: r.changefreq,
      }),
    );
  }

  // 2) Eventi PUBLISHED — quelli con videoUrl YouTube ottengono anche
  //    una sezione <video:video> per il Video Sitemap (Google indicizza
  //    la pagina come "video page").
  //    {@link EventoDto} non espone {@code publishedAt} (a differenza di
  //    PostDto/PageDto/ApprofondimentoDto) — usiamo {@code data} (data
  //    dell'evento) come {@code lastmod} proxy. Per gli eventi questo
  //    e' significativo: quando l'editor riscadenza l'evento, il
  //    {@code data} si aggiorna e Google ri-crawla.
  for (const e of eventi) {
    const loc = `${baseUrl}/eventi/${e.slug}`;
    const lastmod = isoOrNull(e.data);
    const youtubeId = extractYouTubeId(e.videoUrl);
    const video = youtubeId
      ? {
          thumbnailUrl: `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`,
          title: e.titolo,
          description: e.descrizione ?? e.titolo,
          playerUrl: `https://www.youtube.com/embed/${youtubeId}`,
          contentUrl: undefined as string | undefined,
          publicationDate: lastmod,
        }
      : undefined;
    lines.push(urlEntry({ loc, lastmod, changefreq: "weekly", priority: 0.8, video }));
  }

  // 3) Approfondimenti PUBLISHED — ApprofondimentoDto espone {@code data}
  //    (data articolo originale) ma NON {@code publishedAt} (diversamente
  //    da PostDto e PageDto). Usiamo {@code data} come lastmod proxy,
  //    coerente con il trattamento degli eventi.
  for (const a of approfondimenti) {
    const loc = `${baseUrl}/approfondimenti/${a.slug}`;
    const lastmod = isoOrNull(a.data);
    lines.push(urlEntry({ loc, lastmod, changefreq: "monthly", priority: 0.7 }));
  }

  // 4) Posts (blog)
  for (const p of posts) {
    const loc = `${baseUrl}/blog/${p.slug}`;
    const lastmod = isoOrNull(p.publishedAt);
    lines.push(urlEntry({ loc, lastmod, changefreq: "monthly", priority: 0.6 }));
  }

  // 5) Pagine CMS (custom pages)
  for (const pg of pages) {
    // "homepage" e "home" sono il contenuto della home: il loro indirizzo e' "/".
    if (pg.slug === "homepage" || pg.slug === "home") continue;
    const loc = `${baseUrl}/${pg.slug}`;
    const lastmod = isoOrNull(pg.publishedAt);
    lines.push(urlEntry({ loc, lastmod, changefreq: "monthly", priority: 0.5 }));
  }

  // 6) Pagine RELATORE — /eventi/relatore/[slug]
  //    SEO target: "[Nome Relatore] Reggio Emilia". La pagina e' SSR ricca
  //    di contenuto (intro paragraph, topics AI-extracted, lista eventi).
  //    No lastmod affidabile (RelatoreDto non espone updatedAt) → lasciato
  //    null, Google usera' il timestamp del crawl.
  //    Priority 0.6 — sopra blog (0.6) per il loro valore SEO long-tail
  //    su query "[Nome]+[citta']".
  for (const r of relatori) {
    if (!r.slug) continue;
    lines.push(
      urlEntry({
        loc: `${baseUrl}/eventi/relatore/${r.slug}`,
        changefreq: "monthly",
        priority: 0.6,
      }),
    );
  }

  // 7) Pagine AUTORE — /approfondimenti/autore/[slug]
  //    SEO target: "[Nome Autore] Centro Pascal", "[Nome Autore] articoli
  //    rassegna stampa". Autori esterni citati negli approfondimenti
  //    (giornalisti di Tempi/Avvenire/Foglio/...). Priority leggermente
  //    inferiore ai relatori (0.5) perche' l'authority risiede sull'autore
  //    nel suo dominio originale, non sul nostro — noi siamo "aggregatore".
  for (const a of autori) {
    if (!a.slug) continue;
    lines.push(
      urlEntry({
        loc: `${baseUrl}/approfondimenti/autore/${a.slug}`,
        changefreq: "monthly",
        priority: 0.5,
      }),
    );
  }

  // 8) Video dal canale YouTube (RSS). Li ancoriamo a una landing page
  //    interna {@code /video/{videoId}} per rispettare il vincolo Google
  //    "video sitemap content should be located on the same domain".
  //    Se la landing non esiste ancora, Google segnalera' un soft-404
  //    sul video — ma le pagine eventi/approfondimenti col video
  //    embeddato sono gia' indicizzate (sopra). E' una pre-condizione
  //    perche' tu possa creare una pagina /video o /canale-youtube
  //    quando vuoi senza dover rigenerare nulla.
  for (const v of youtubeVideos) {
    const loc = `${baseUrl}/video/${v.videoId}`;
    lines.push(
      urlEntry({
        loc,
        lastmod: isoOrNull(v.updatedAt),
        changefreq: "never", // un video pubblicato non cambia
        priority: 0.4,
        video: {
          thumbnailUrl: v.thumbnailUrl,
          title: v.title,
          description: v.description || v.title,
          playerUrl: v.embedUrl,
          contentUrl: undefined,
          publicationDate: isoOrNull(v.publishedAt),
        },
      }),
    );
  }

  lines.push(`</urlset>`);
  return lines.join("\n");
}

/** Costruisce un singolo blocco <url>...</url>. */
function urlEntry(opts: {
  loc: string;
  lastmod?: string | null;
  changefreq?: string;
  priority?: number;
  video?: {
    thumbnailUrl: string;
    title: string;
    description: string;
    playerUrl?: string;
    contentUrl?: string;
    publicationDate?: string | null;
  };
}): string {
  const parts: string[] = ["  <url>"];
  parts.push(`    <loc>${escapeXml(opts.loc)}</loc>`);
  if (opts.lastmod) parts.push(`    <lastmod>${escapeXml(opts.lastmod)}</lastmod>`);
  if (opts.changefreq) parts.push(`    <changefreq>${opts.changefreq}</changefreq>`);
  if (opts.priority != null) parts.push(`    <priority>${opts.priority.toFixed(1)}</priority>`);
  if (opts.video) {
    parts.push(`    <video:video>`);
    parts.push(`      <video:thumbnail_loc>${escapeXml(opts.video.thumbnailUrl)}</video:thumbnail_loc>`);
    parts.push(`      <video:title>${escapeXml(opts.video.title).slice(0, 100)}</video:title>`);
    parts.push(`      <video:description>${escapeXml(opts.video.description).slice(0, 2048)}</video:description>`);
    if (opts.video.playerUrl) {
      parts.push(`      <video:player_loc allow_embed="yes">${escapeXml(opts.video.playerUrl)}</video:player_loc>`);
    }
    if (opts.video.contentUrl) {
      parts.push(`      <video:content_loc>${escapeXml(opts.video.contentUrl)}</video:content_loc>`);
    }
    if (opts.video.publicationDate) {
      parts.push(`      <video:publication_date>${escapeXml(opts.video.publicationDate)}</video:publication_date>`);
    }
    parts.push(`      <video:family_friendly>yes</video:family_friendly>`);
    parts.push(`    </video:video>`);
  }
  parts.push("  </url>");
  return parts.join("\n");
}

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Restituisce un ISO timestamp valido, o null. */
function isoOrNull(v?: string | null): string | null {
  if (!v) return null;
  try {
    // Accetta sia "2024-01-15T10:00:00Z" sia "2024-01-15" sia formato Date.
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return null;
    return d.toISOString();
  } catch {
    return null;
  }
}

/**
 * Estrae il video ID YouTube da una URL nelle varie forme accettate:
 *   - https://www.youtube.com/watch?v=VIDEO_ID
 *   - https://youtu.be/VIDEO_ID
 *   - https://www.youtube.com/embed/VIDEO_ID
 *   - https://www.youtube.com/shorts/VIDEO_ID
 *   - https://www.youtube.com/v/VIDEO_ID
 * Ritorna null se non e' un URL YouTube riconoscibile.
 */
function extractYouTubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?(?:.*&)?v=)([\w-]{11})/i,
    /(?:youtu\.be\/)([\w-]{11})/i,
    /(?:youtube\.com\/(?:embed|v|shorts)\/)([\w-]{11})/i,
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) return m[1];
  }
  return null;
}
