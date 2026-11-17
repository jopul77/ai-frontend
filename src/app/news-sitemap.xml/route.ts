/**
 * News Sitemap — formato Google News Sitemap specifico per inclusione in
 * Google News.
 *
 * <p><a href="https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap">Spec ufficiale Google</a>:
 * sitemap dedicata che lista SOLO articoli pubblicati negli ultimi 2 giorni
 * (Google ignora entry piu' vecchie). Massimo 1.000 URL per sitemap.</p>
 *
 * <p><strong>Differenze rispetto al sitemap.xml standard:</strong></p>
 * <ul>
 *   <li>Namespace {@code xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"}</li>
 *   <li>Ogni {@code <url>} contiene un {@code <news:news>} con
 *       {@code publication.name}, {@code publication.language},
 *       {@code publication_date}, {@code title}</li>
 *   <li>Solo articoli &lt;= 48h (Google li filtra comunque, ma evitiamo lo
 *       spam dell'endpoint)</li>
 *   <li>Solo {@code /approfondimenti/*} — gli eventi sono pagine di servizio,
 *       non news</li>
 * </ul>
 *
 * <p><strong>Eligibility Google News</strong>: includere questo sitemap NON
 * garantisce l'inclusione. Google valuta autonomamente in base a:
 * - frequenza pubblicazione (idealmente diversi articoli/settimana)
 * - originalita' contenuto (NewsArticle schema gia' aggiunto)
 * - reputazione dominio
 * - struttura visibile dei post (author byline, data, body sostanziale)
 * - assenza di duplicato esatto di articoli di altre testate
 *
 * Tempistica realistica: 2-6 mesi prima che Google decida l'inclusione,
 * anche con tutti i segnali tecnici corretti.</p>
 *
 * <p><strong>Rev-validation</strong>: 30 minuti — vogliamo che le news
 * appaiano in Google News appena pubblicate. Trade-off con carico backend
 * accettabile dato che la lista e' max 1000 entry.</p>
 */

import { api, type ApprofondimentoDto } from "@/lib/api";
import type { NextRequest } from "next/server";

// 30min cache: news vuole freschezza, ma 30 minuti e' un buon equilibrio
// rispetto a chiamare il backend ad ogni request.
export const revalidate = 1800;

// Google News richiede articoli pubblicati nelle ULTIME 48 ore. Oltre,
// vengono ignorati dal crawler News.
const MAX_AGE_HOURS = 48;

// Quante pagine di approfondimenti scarichiamo dal backend per filtrare i
// recenti. 200 e' ampio buffer per cluster di publication intense (anche se
// pubblichi 20 articoli/giorno, 200 copre 10 giorni di archivio — molto
// piu' del finestra 48h).
const BACKEND_FETCH_SIZE = 200;

export async function GET(req: NextRequest) {
  const baseUrl = resolveBaseUrl(req);
  const cutoff = Date.now() - MAX_AGE_HOURS * 60 * 60 * 1000;

  let recenti: ApprofondimentoDto[] = [];
  try {
    const res = await api.approfondimenti.list({ size: BACKEND_FETCH_SIZE });
    recenti = (res.items || []).filter((a) => {
      if (!a.data) return false;
      const ts = Date.parse(a.data);
      return Number.isFinite(ts) && ts >= cutoff;
    });
  } catch {
    recenti = [];
  }

  const urls = recenti.map((a) => {
    // ISO timestamp con TZ +02:00 per coerenza con altre date emesse
    // (Europe/Rome). Date.toISOString restituisce UTC con "Z" — accettato
    // da Google.
    const isoDate = new Date(a.data).toISOString();
    return `  <url>
    <loc>${baseUrl}/approfondimenti/${escapeXml(a.slug)}</loc>
    <news:news>
      <news:publication>
        <news:name>Centro Culturale Blaise Pascal</news:name>
        <news:language>it</news:language>
      </news:publication>
      <news:publication_date>${isoDate}</news:publication_date>
      <news:title>${escapeXml(a.titolo)}</news:title>
    </news:news>
  </url>`;
  });

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls.join("\n")}
</urlset>
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
    },
  });
}

function resolveBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${protocol}://${host}`;
  return "https://ccpascal.it";
}

/** Escape minimale per inserire stringhe utente in XML. */
function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
