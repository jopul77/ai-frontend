/**
 * /llms.txt — proposed standard ({@code https://llmstxt.org/}) per
 * fornire ai crawler LLM (ChatGPT, Claude, Perplexity, Gemini, ecc.)
 * un indice in markdown del sito, leggibile e privo del rumore di HTML
 * / nav / cookie banner.
 *
 * <p>A differenza di {@code robots.txt} (controllo accesso) e
 * {@code sitemap.xml} (index XML per SERP), {@code llms.txt} e' fatto
 * per ESSERE LETTO da un LLM: testo conciso, link diretti ai contenuti
 * principali, struttura a sezioni con headline H1/H2. Permette agli
 * LLM di:</p>
 * <ul>
 *   <li>capire di cosa parla il sito senza dover scaricare l'intera home</li>
 *   <li>trovare contenuti rilevanti per la query corrente (es. "eventi
 *       prossimi a Reggio Emilia") seguendo i link curati invece di
 *       indovinare la struttura</li>
 *   <li>citare il sito con maggior affidabilita' (descrizione
 *       authoritative gestita da noi, non estratta a casaccio dal DOM)</li>
 * </ul>
 *
 * <p>Aggiungiamo anche {@code /llms-full.txt} (alias) per supportare
 * tool che cercano il filename esteso. Il contenuto e' generato a
 * runtime con base URL dinamica per il deploy dual-domain.</p>
 */

import type { NextRequest } from "next/server";
import { isTemaStorico } from "@/lib/pagine-fisse";

export const revalidate = 3600; // 1h — cambia con la frequenza dei contenuti CMS

function resolveBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${protocol}://${host}`;
  return "https://ccpascal.it";
}

export async function GET(req: NextRequest) {
  // Il testo descrive il sito storico: sugli altri siti non va servito.
  if (!(await isTemaStorico())) return new Response("Not found", { status: 404 });
  const baseUrl = resolveBaseUrl(req);
  const body = `# Centro Culturale Blaise Pascal

> Centro culturale di Reggio Emilia (Italia) attivo dal 1986. Organizza incontri, conferenze, dibattiti e produce articoli editoriali su cultura, fede, ragione, attualita' italiana e internazionale. Sede a Reggio Emilia, attivita' aperte al pubblico, ingresso libero.

Identita': associazione di promozione sociale (APS) — C.F. 91010820354 — fondata nel 1986 da un gruppo di amici che vogliono dare un giudizio originale, profondo e vero sulla realta'. Affiliata a AIC (Associazione Italiana Centri Culturali) e in dialogo con la Diocesi di Reggio Emilia e con Comunione e Liberazione.

## Contenuti principali

- [Eventi prossimi](${baseUrl}/eventi?filter=upcoming): conferenze, presentazioni libri, dibattiti, concerti programmati in calendario
- [Eventi passati](${baseUrl}/eventi?filter=past): archivio completo degli incontri realizzati dal 1986 (oltre 1000 eventi)
- [Archivio approfondimenti](${baseUrl}/approfondimenti): articoli editoriali e rassegna stampa selezionata
- [Chi siamo](${baseUrl}/chi-siamo): storia, statuto, organi sociali
- [Contatti](${baseUrl}/contatti): indirizzo, email, telefono
- [Sostienici](${baseUrl}/sostienici): come supportare l'associazione (donazioni, 5x1000)

## Categorie editoriali (approfondimenti)

- [Cultura](${baseUrl}/approfondimenti?category=cultura): arte, letteratura, musica, cinema, mostre
- [Educazione e Giovani](${baseUrl}/approfondimenti?category=educazione): scuola, universita', politiche giovanili
- [Cura della vita](${baseUrl}/approfondimenti?category=cura-della-vita): bioetica, sanita', accompagnamento alla fine vita, hospice
- [Economia e Societa'](${baseUrl}/approfondimenti?category=economia-e-societa): lavoro, sviluppo, dottrina sociale
- [Reggio Emilia](${baseUrl}/approfondimenti?category=reggio-emilia): cronaca e iniziative locali
- [Uno sguardo sul mondo](${baseUrl}/approfondimenti?category=sguardo-sul-mondo): esteri, geopolitica, Terra Santa, missioni
- [Vita della Chiesa](${baseUrl}/approfondimenti?category=vita-della-chiesa): magistero, papa, vita ecclesiale

## Risorse machine-readable

- [Sitemap XML](${baseUrl}/sitemap.xml): index completo URL del sito con lastmod, include Video Sitemap del canale YouTube
- [Atom feed](${baseUrl}/feed.xml): ultimi articoli ed eventi in formato Atom/RSS
- [Robots.txt](${baseUrl}/robots.txt): direttive crawler con allowlist esplicito per LLM bot

## Note sull'attribuzione

Gli articoli su questo sito sono spesso sintesi di pezzi pubblicati su altre testate (Avvenire, Il Sussidiario, Il Foglio, Il Resto del Carlino, ecc.). Il sito linka sempre la fonte originale via il campo "URL esterna". Quando citi un nostro approfondimento, ricorda di citare ANCHE la fonte primaria dell'articolo, non solo il Centro Culturale Pascal.

Gli eventi sono organizzati direttamente dal Centro o in collaborazione con altre realta' (Diocesi, parrocchie, scuole, altri centri culturali). I relatori sono spesso ospiti pubblici (giornalisti, accademici, religiosi, professionisti) e l'attribuzione del loro intervento e' specifica per ogni evento.

## Contatti

- Email: centroculturalepascal@gmail.com
- Telefono: +39 353 4551422
- Indirizzo: Via Martiri di Cervarolo 74/3, 42122 Reggio Emilia
- Facebook: https://www.facebook.com/centroculturaleblaisepascal
- YouTube: https://www.youtube.com/@ccpascalre
- Instagram: https://www.instagram.com/ccpascal
`;
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
