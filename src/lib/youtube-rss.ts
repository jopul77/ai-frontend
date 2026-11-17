/**
 * Helper per fetchare + parsare il feed Atom dei video del canale YouTube.
 *
 * <p>YouTube espone un feed RSS/Atom pubblico per ogni canale all'URL
 * {@code https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}}.
 * Il feed contiene fino agli ultimi 15 video pubblicati, gratis, senza
 * bisogno di API key Google Cloud.</p>
 *
 * <p>Format Atom semplificato dell'entry:</p>
 * <pre>
 * &lt;entry&gt;
 *   &lt;yt:videoId&gt;VIDEO_ID&lt;/yt:videoId&gt;
 *   &lt;title&gt;Titolo video&lt;/title&gt;
 *   &lt;link rel="alternate" href="https://www.youtube.com/watch?v=VIDEO_ID"/&gt;
 *   &lt;published&gt;2024-01-15T10:00:00+00:00&lt;/published&gt;
 *   &lt;updated&gt;2024-01-16T12:00:00+00:00&lt;/updated&gt;
 *   &lt;media:group&gt;
 *     &lt;media:title&gt;...&lt;/media:title&gt;
 *     &lt;media:thumbnail url="..." width="480" height="360"/&gt;
 *     &lt;media:description&gt;...&lt;/media:description&gt;
 *   &lt;/media:group&gt;
 * &lt;/entry&gt;
 * </pre>
 *
 * <p>Parsing fatto a regex perché Next.js non ha un XML parser
 * built-in e l'XML del feed YouTube è ben formato/stabile. Pragmatic
 * tradeoff: dependency-free, sufficiente per il caso d'uso (sitemap).</p>
 */

export interface YouTubeVideoEntry {
  /** Video ID (es. "dQw4w9WgXcQ") — chiave stabile, da usare per la URL embed. */
  videoId: string;
  /** Titolo visibile. */
  title: string;
  /** URL di watch (es. "https://www.youtube.com/watch?v=VIDEO_ID"). */
  watchUrl: string;
  /** URL embed (es. "https://www.youtube.com/embed/VIDEO_ID") per <video:player_loc>. */
  embedUrl: string;
  /** URL thumbnail (di solito 480x360 hqdefault). */
  thumbnailUrl: string;
  /** Descrizione (può essere lunga, troncare in caller se serve). */
  description: string;
  /** ISO timestamp pubblicazione. */
  publishedAt: string;
  /** ISO timestamp ultima modifica (di solito = published). */
  updatedAt: string;
}

/**
 * Fetcha il feed RSS Atom del canale e ritorna gli ultimi N video.
 * In caso di fetch failed o channelId mancante, ritorna [] (no throw):
 * il sitemap deve essere resiliente a YouTube down/blocked.
 *
 * @param channelId Channel ID (formato {@code UCxxxxxxxxxxxxxxxxxxxxxx}).
 *                  Se vuoto/undefined → ritorna [] (no-op).
 * @param fetchTimeoutMs timeout chiamata YouTube (default 5s). Il sitemap
 *                       non deve aspettare in eterno.
 */
export async function fetchYouTubeChannelVideos(
  channelId: string | undefined | null,
  fetchTimeoutMs = 5000,
): Promise<YouTubeVideoEntry[]> {
  if (!channelId || !channelId.trim()) return [];
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId.trim())}`;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), fetchTimeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      // Cache 1h: il sitemap viene rigenerato periodicamente, niente bisogno
      // di hammerare YouTube ad ogni request del bot Google.
      next: { revalidate: 3600 },
      headers: { "Accept": "application/atom+xml, application/xml, text/xml" },
    });
    clearTimeout(timeout);
    if (!res.ok) {
      console.warn(`[youtube-rss] channel ${channelId} status ${res.status}`);
      return [];
    }
    const xml = await res.text();
    return parseAtomFeed(xml);
  } catch (e) {
    console.warn(`[youtube-rss] fetch failed for channel ${channelId}:`,
      e instanceof Error ? e.message : String(e));
    return [];
  }
}

/**
 * Estrae le <entry> da un feed Atom YouTube via regex. Tollerante a:
 * - whitespace/newline variabili
 * - entry senza thumbnail o senza descrizione (campi opzionali → "")
 * - prefisso namespace variabile (yt:, media: assunti come letterali)
 */
function parseAtomFeed(xml: string): YouTubeVideoEntry[] {
  const out: YouTubeVideoEntry[] = [];
  // Split per <entry>...</entry> (multi-line)
  const entryRe = /<entry[\s\S]*?<\/entry>/g;
  const entries = xml.match(entryRe) ?? [];
  for (const entry of entries) {
    const videoId = textOf(entry, "yt:videoId") || textOf(entry, "videoId");
    if (!videoId) continue;
    const title = textOf(entry, "title");
    const watchUrl = attrOf(entry, "link", "href")
      || `https://www.youtube.com/watch?v=${videoId}`;
    const embedUrl = `https://www.youtube.com/embed/${videoId}`;
    const thumbnailUrl = attrOf(entry, "media:thumbnail", "url")
      || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
    const description = textOf(entry, "media:description");
    const publishedAt = textOf(entry, "published");
    const updatedAt = textOf(entry, "updated") || publishedAt;
    out.push({
      videoId,
      title: title.trim(),
      watchUrl,
      embedUrl,
      thumbnailUrl,
      description: description.trim(),
      publishedAt,
      updatedAt,
    });
  }
  return out;
}

/** Estrae il text content del primo tag <name>...</name> trovato nell'XML. */
function textOf(xml: string, tag: string): string {
  const escaped = tag.replace(/:/g, "\\:");
  const re = new RegExp(`<${escaped}[^>]*>([\\s\\S]*?)<\\/${escaped}>`, "i");
  const m = xml.match(re);
  return m ? decodeXmlEntities(m[1]) : "";
}

/** Estrae l'attributo {attr} del primo tag <name ...>. */
function attrOf(xml: string, tag: string, attr: string): string {
  const escaped = tag.replace(/:/g, "\\:");
  const re = new RegExp(`<${escaped}[^>]*\\s${attr}\\s*=\\s*["']([^"']+)["']`, "i");
  const m = xml.match(re);
  return m ? decodeXmlEntities(m[1]) : "";
}

/** Decode delle entità XML basilari ammesse nel feed. */
function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}
