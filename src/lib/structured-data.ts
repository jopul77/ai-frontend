import { isMediaPlaceholderUrl } from "@/lib/media-url";

/**
 * Centralized schema.org JSON-LD builders.
 *
 * <p>Generano oggetti JSON-LD compatti per le entita' del sito:
 * Organization, WebSite, Event, Article, VideoObject, BreadcrumbList.
 * Sono pure-data functions (no React) — il rendering nel DOM lo fa
 * {@code <JsonLd />} che embedda in {@code <script type="application/ld+json">}.</p>
 *
 * <p>Razionale:</p>
 * <ul>
 *   <li><b>SEO classico</b>: Google e Bing usano schema.org per i rich
 *       result (event cards, article carousel, video preview).</li>
 *   <li><b>GEO / AI search</b>: ChatGPT Search, Perplexity, Claude,
 *       Gemini parse JSON-LD per estrarre fatti citabili in modo
 *       affidabile, senza dover scrappare il DOM. Pagine con structured
 *       data ben fatto vengono citate molto piu' spesso.</li>
 * </ul>
 *
 * <p>Tutti i builder ritornano un Record (non una stringa) cosi' il
 * caller puo' fare merge, spread, o accumulare piu' entita' in un
 * singolo {@code <script>} con {@code "@graph": [...]}.</p>
 */

/** Base URL canonica del sito, override-abile via env. */
const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
  "https://ccpascal.it";

const ORG_NAME = "Centro Culturale Blaise Pascal";
const ORG_LEGAL_NAME = "Centro Culturale Blaise Pascal APS";
const ORG_LOGO = `${SITE_URL}/logo.png`;
const ORG_HERO = `${SITE_URL}/hero-apertura.jpg`;

// ─────────────────────────────────────────────────────────────────────
//  Organization + WebSite (top-level, da emettere in root layout)
// ─────────────────────────────────────────────────────────────────────

/**
 * schema.org/Organization — dati associativi del Centro.
 *
 * <p>SEO/GEO upgrade:</p>
 * <ul>
 *   <li>{@code @type} e' un ARRAY ["NGO","EducationalOrganization"]: e'
 *       il modo schema.org-canonical per dichiarare un'APS culturale.
 *       Google riconosce entrambi i tipi e abilita rich result piu'
 *       specifici (NGO → sidebar "About this organization",
 *       EducationalOrganization → carosello eventi/programmi).</li>
 *   <li>{@code geo} GeoCoordinates: coordinate fisiche della sede,
 *       prerequisito per apparire in Google Maps + query "near me"
 *       + popolamento del Knowledge Panel con la mappa. Coordinate
 *       di Via Martiri di Cervarolo 74/3, 42122 Reggio Emilia.</li>
 *   <li>{@code hasMap}: link diretto a Google Maps — backup discovery
 *       se il geocoder ha problemi col civico.</li>
 *   <li>{@code areaServed}: la nostra audience principale e' la citta'
 *       di Reggio Emilia ma anche la provincia; aiuta nelle query
 *       "centro culturale provincia reggio emilia".</li>
 * </ul>
 */
export function buildOrganization() {
  return {
    "@type": ["NGO", "EducationalOrganization"],
    "@id": `${SITE_URL}/#organization`,
    name: ORG_NAME,
    legalName: ORG_LEGAL_NAME,
    // SEO-FIX query "Pascal Reggio Emilia": utenti cercano la forma abbreviata
    //   "Pascal Reggio Emilia" piu' di "Centro Culturale Blaise Pascal Reggio Emilia"
    //   (GSC conferma). Aggiungiamo la forma abbreviata come alternateName
    //   esplicito — Google la legge come query equivalente del brand.
    alternateName: [
      "CC Blaise Pascal",
      "Centro Culturale Pascal",
      "CCBP Reggio Emilia",
      "Pascal Reggio Emilia",
      "Pascal RE",
    ],
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: ORG_LOGO,
      width: 512,
      height: 512,
    },
    image: ORG_HERO,
    description:
      "Il Centro Culturale Blaise Pascal APS nasce a Reggio Emilia nel 1986 dall'amicizia di persone che vogliono dare un giudizio originale, profondo e vero su tutta la realta'.",
    foundingDate: "1986",
    foundingLocation: {
      "@type": "Place",
      name: "Reggio Emilia",
      address: {
        "@type": "PostalAddress",
        addressLocality: "Reggio Emilia",
        addressRegion: "RE",
        addressCountry: "IT",
      },
    },
    email: "centroculturalepascal@gmail.com",
    telephone: "+39 353 4551422",
    taxID: "91010820354",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Via Martiri di Cervarolo 74/3",
      addressLocality: "Reggio Emilia",
      postalCode: "42122",
      addressRegion: "RE",
      addressCountry: "IT",
    },
    geo: {
      "@type": "GeoCoordinates",
      // Coordinate approssimate di Via Martiri di Cervarolo 74/3, Reggio Emilia.
      // Se servisse precisione al metro, sostituire con i valori dal
      // geocoder ufficiale (Google Maps Geocoding o Nominatim/OSM).
      latitude: 44.6987,
      longitude: 10.6308,
    },
    hasMap: "https://www.google.com/maps/search/?api=1&query=Via+Martiri+di+Cervarolo+74%2F3+Reggio+Emilia",
    areaServed: [
      { "@type": "City", name: "Reggio Emilia" },
      { "@type": "AdministrativeArea", name: "Provincia di Reggio Emilia" },
      { "@type": "AdministrativeArea", name: "Emilia-Romagna" },
    ],
    sameAs: [
      "https://www.facebook.com/centroculturaleblaisepascal",
      "https://www.youtube.com/@ccpascalre",
      "https://www.instagram.com/ccpascal",
      // Google Business Profile — share URL pubblico. Forte segnale di
      // identita' verificata: Google associa esplicitamente sito CC Pascal
      // ↔ profilo GBP ↔ knowledge panel. Boost local SEO determinante.
      // Vedi: https://developers.google.com/search/docs/appearance/structured-data/local-business
      "https://share.google/x2eMzWpT80Whx90gw",
    ],
    // SEO-FIX target query "cultura Reggio Emilia": signal espliciti a Google
    // sui temi trattati dal Centro. {@code knowsAbout} e' un campo Schema.org
    // standard usato per la topical authority. {@code keywords} non e' standard
    // schema.org ma Google lo legge come hint complementare. {@code slogan}
    // appare in alcuni rich result e SERP knowledge panel.
    slogan: "Cultura, fede e ragione a Reggio Emilia dal 1986",
    knowsAbout: [
      "cultura",
      "eventi culturali Reggio Emilia",
      "conferenze culturali",
      "incontri culturali",
      "fede cristiana",
      "educazione e giovani",
      "vita della chiesa",
      "letteratura",
      "geopolitica",
      "storia contemporanea",
      // SEO-FIX query "Pascal Reggio Emilia": rinforziamo la query
      // exact-match come topic conosciuto dell'entita'.
      "Pascal Reggio Emilia",
      "Centro Pascal Reggio Emilia",
    ],
    keywords:
      "Pascal Reggio Emilia, Centro Pascal, centro culturale Pascal, centro culturale, Reggio Emilia, cultura, conferenze, incontri, eventi culturali, associazione culturale, fede e ragione, Blaise Pascal, comunione e liberazione",
  };
}

/** schema.org/WebSite — site-wide identity + potential SearchAction. */
export function buildWebSite() {
  return {
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: ORG_NAME,
    inLanguage: "it-IT",
    publisher: { "@id": `${SITE_URL}/#organization` },
    description:
      "Eventi, approfondimenti e iniziative culturali del Centro Culturale Blaise Pascal di Reggio Emilia.",
  };
}

/** Pacchetto root: Organization + WebSite in un unico @graph. */
export function buildRootGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [buildOrganization(), buildWebSite()],
  };
}

// ─────────────────────────────────────────────────────────────────────
//  Event (per /eventi/[slug])
// ─────────────────────────────────────────────────────────────────────

export interface EventInput {
  slug: string;
  titolo: string;
  descrizione?: string | null;
  /** ISO date (YYYY-MM-DD) o ISO timestamp. */
  data: string;
  /** opzionale, default = data dell'evento. */
  dataFine?: string | null;
  oraInizio?: string | null;
  oraFine?: string | null;
  luogo?: string | null;
  indirizzo?: string | null;
  /** URL immagine assoluta (foto evento o volantino). */
  imageUrl?: string | null;
  /** Lista relatori con nome (sono i performer per schema.org). */
  relatori?: Array<{ nome: string; slug?: string }>;
  organizzatori?: string | null;
  /** URL video YouTube (se l'evento e' stato video-ripreso). */
  videoUrl?: string | null;
}

/** Combina data + ora per ottenere un ISO timestamp con TZ Europe/Rome. */
function combineDateTime(date: string, time?: string | null): string {
  if (!date) return date;
  // Estrai YYYY-MM-DD dalla data (puo' arrivare come ISO timestamp).
  const datePart = date.length >= 10 ? date.slice(0, 10) : date;
  const timePart = time && /^\d{2}:\d{2}/.test(time) ? time.slice(0, 5) : null;
  // Europe/Rome = +02:00 in DST, +01:00 d'inverno. Schema.org accetta
  // ISO senza TZ — i parser lo trattano come "wall time" del luogo.
  return timePart ? `${datePart}T${timePart}:00` : datePart;
}

/**
 * SEO-FIX (Google Search Console "Missing field endDate" su Rich Result Event):
 *   schema.org/Event ha endDate RACCOMANDATO (non required) ma quando manca,
 *   Google declassa l'eligibility del rich result e logga warning per ogni
 *   pagina evento. La maggioranza dei nostri eventi non ha dataFine/oraFine
 *   esplicite nel DB (sono incontri serali singoli, ~1-2h tipica).
 *
 *   Default sensato: startDate + 2h se l'evento ha ora di inizio (gli incontri
 *   Pascal sono ~1.5h tipici, 2h e' un buffer prudente). Se l'evento e' solo
 *   data-senza-ora (all-day), endDate = stesso giorno (semantica corretta
 *   per "evento di una giornata").
 *
 *   Funzione safe: se startDate non ha "T" (date-only) o oraInizio non e'
 *   valida, ritorna il startDate stesso (semantica all-day, accetto).
 */
function defaultEndDate(startDate: string): string {
  if (!startDate.includes("T")) return startDate; // date-only → all-day evento
  const [datePart, timePart] = startDate.split("T");
  const match = /^(\d{2}):(\d{2})/.exec(timePart);
  if (!match) return startDate;
  const hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  // +2h, cap a 23:59 stesso giorno (per non scavalcare la mezzanotte e
  // creare ambiguita' sul giorno reale dell'evento — i nostri incontri
  // serali iniziano 18:00-21:00 quindi 2h va sempre dentro lo stesso giorno).
  const totalMins = Math.min(hh * 60 + mm + 120, 23 * 60 + 59);
  const newHh = String(Math.floor(totalMins / 60)).padStart(2, "0");
  const newMm = String(totalMins % 60).padStart(2, "0");
  return `${datePart}T${newHh}:${newMm}:00`;
}

/** schema.org/Event — pagina dettaglio evento. */
/**
 * Gazetteer venue ricorrenti del Centro Pascal. Match per substring
 * case-insensitive sul campo {@code luogo} dell'evento. Tutto a Reggio Emilia.
 *
 * <p>Aggiornare quando si aggiunge un nuovo venue ricorrente. Per venue
 * "one-shot" e' meglio che l'editor popoli esplicitamente il campo
 * {@code indirizzo} dell'evento.</p>
 */
const KNOWN_VENUES: ReadonlyArray<{
  match: RegExp;
  streetAddress: string;
  postalCode: string;
  geo?: { latitude: number; longitude: number };
}> = [
  // Cinema Cristallo / Ex Cinema Cristallo — Via Ferrari Bonini 4
  {
    match: /(ex\s*)?cinema\s*cristallo|ferrari\s*bonini/i,
    streetAddress: "Via Ferrari Bonini 4",
    postalCode: "42121",
    geo: { latitude: 44.6964, longitude: 10.6306 },
  },
  // Sede legale Centro Pascal — Via Martiri di Cervarolo 74/3
  {
    match: /martiri\s*di\s*cervarolo|sede\s*pascal/i,
    streetAddress: "Via Martiri di Cervarolo 74/3",
    postalCode: "42122",
    geo: { latitude: 44.6987, longitude: 10.6308 },
  },
];

/**
 * Costruisce il blocco {@code location} di un Event con address SEMPRE
 * popolato. Match il {@code luogo} contro {@link KNOWN_VENUES}: se trovato,
 * usa streetAddress/postalCode/geo del gazetteer; altrimenti emette il
 * minimo (locality + country) usando {@code indirizzo} esplicito come
 * streetAddress se valorizzato.
 */
function buildEventLocation(luogo: string, indirizzo: string | null) {
  const venue = KNOWN_VENUES.find((v) => v.match.test(luogo));
  const address: Record<string, unknown> = {
    "@type": "PostalAddress",
    addressLocality: "Reggio Emilia",
    addressRegion: "RE",
    addressCountry: "IT",
  };
  if (venue) {
    address.streetAddress = venue.streetAddress;
    address.postalCode = venue.postalCode;
  } else if (indirizzo) {
    address.streetAddress = indirizzo;
  } else {
    // Fallback: usa il nome del luogo come streetAddress (meglio di niente
    // per Google — uno streetAddress c'e' sempre).
    address.streetAddress = luogo;
  }
  const place: Record<string, unknown> = {
    "@type": "Place",
    name: luogo,
    address,
  };
  if (venue?.geo) {
    place.geo = {
      "@type": "GeoCoordinates",
      latitude: venue.geo.latitude,
      longitude: venue.geo.longitude,
    };
  }
  return place;
}

export function buildEvent(e: EventInput) {
  const startDate = combineDateTime(e.data, e.oraInizio);
  // endDate SEMPRE emesso (vedi defaultEndDate per il razionale).
  // Priorita': dataFine esplicito > oraFine sullo stesso giorno > default +2h.
  // Estratta la nested ternary (sonar:S3358) in if-chain leggibile.
  let endDate: string;
  if (e.dataFine) {
    endDate = combineDateTime(e.dataFine, e.oraFine ?? null);
  } else if (e.oraFine) {
    endDate = combineDateTime(e.data, e.oraFine);
  } else {
    endDate = defaultEndDate(startDate);
  }

  const performers = (e.relatori ?? [])
    .filter((r) => r.nome?.trim())
    .map((r) => ({
      "@type": "Person",
      name: r.nome,
      ...(r.slug ? { url: `${SITE_URL}/eventi/relatore/${r.slug}` } : {}),
    }));

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    "@id": `${SITE_URL}/eventi/${e.slug}#event`,
    name: e.titolo,
    description: e.descrizione || e.titolo,
    startDate,
    // endDate sempre presente — vedi defaultEndDate() per il fallback (+2h o stesso giorno).
    endDate,
    // Event status / mode: l'unica modalita' Centro Culturale e' in presenza.
    eventStatus: "https://schema.org/EventScheduled",
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    // BUG-FIX rich-results-address (V2 — venue gazetteer):
    //   Google Rich Results Test segnalava {@code location.address} come
    //   "campo facoltativo mancante" quando l'editor non popolava
    //   {@code evento.indirizzo} o quando lo metteva nel campo
    //   {@code luogo} come stringa libera ("Cinema Cristallo Via Ferrari
    //   Bonini 4 Reggio Emilia"). Per i venue ricorrenti del Centro
    //   (Cinema Cristallo, sede APS, ecc.) abbiamo un gazetteer interno
    //   che, dato il nome del luogo, restituisce {@code streetAddress},
    //   {@code postalCode} e {@code geo} coordinates → location SEMPRE
    //   completa, indipendente da come l'editor scrive il campo libero.
    //   Per venue sconosciuti fallback al minimo (locality + country).
    // SEO-FIX GSC "Campo mancante address (in location)": location SEMPRE
    // emesso con address completo. Se l'evento non ha luogo, usiamo la sede del
    // Centro (così Google ha sempre location+address validi).
    location: buildEventLocation(e.luogo || "Centro Culturale Blaise Pascal", e.indirizzo ?? null),
    ...(e.imageUrl ? { image: [e.imageUrl] } : {}),
    // SEO-FIX GSC "Campo mancante performer": performer SEMPRE presente. Se
    // l'evento non ha relatori espliciti, fallback all'organizzazione che
    // presenta l'incontro (accettato da schema.org: performer può essere
    // Person o Organization).
    performer:
      performers.length > 0
        ? performers
        : [{ "@type": "Organization", name: "Centro Culturale Blaise Pascal", "@id": `${SITE_URL}/#organization` }],
    organizer: {
      "@id": `${SITE_URL}/#organization`,
    },
    // Default offers: ingresso libero (i nostri eventi sono gratuiti).
    // Se in futuro si introducono biglietti, qui va valorizzato price/availability.
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "EUR",
      availability: "https://schema.org/InStock",
      url: `${SITE_URL}/eventi/${e.slug}`,
      validFrom: new Date().toISOString().slice(0, 10),
    },
    url: `${SITE_URL}/eventi/${e.slug}`,
  };
}

// ─────────────────────────────────────────────────────────────────────
//  Known publications (per arricchimento sourceOrganization Article)
// ─────────────────────────────────────────────────────────────────────

/**
 * Lookup table delle testate giornalistiche/blog ricorrenti come fonti
 * degli approfondimenti. Quando il campo {@code fonte} matcha (o
 * {@code urlEsterna} ha hostname noto), arricchiamo {@code sourceOrganization}
 * con type, url e descrizione → trust signal molto piu' forte per
 * Google e per gli LLM, che possono collegare la nostra sintesi alla
 * publication entity ufficiale.
 *
 * <p>Le chiavi sono normalizzate (lowercase + trim) per match
 * tolerant alle variazioni editoriali ("Tempi" / "tempi" / "tempi.it"
 * matchano tutti la stessa entry).</p>
 */
type PublicationKind = "NewsMediaOrganization" | "Organization";

interface KnownPublication {
  /** Nome ufficiale (con maiuscole corrette). */
  name: string;
  /** Hostname senza www / protocollo (es. "tempi.it"). */
  hostname: string;
  /** URL canonical homepage. */
  url: string;
  /** Schema.org type: NewsMediaOrganization per quotidiani/agenzie,
   *  Organization per il resto (diocesi, blog, ecc.). */
  kind: PublicationKind;
}

const KNOWN_PUBLICATIONS: KnownPublication[] = [
  // Top nazionali ricorrenti negli approfondimenti
  { name: "Tempi",              hostname: "tempi.it",            url: "https://www.tempi.it",            kind: "NewsMediaOrganization" },
  { name: "Il Sussidiario",     hostname: "ilsussidiario.net",   url: "https://www.ilsussidiario.net",   kind: "NewsMediaOrganization" },
  { name: "Avvenire",           hostname: "avvenire.it",         url: "https://www.avvenire.it",         kind: "NewsMediaOrganization" },
  { name: "Il Foglio",          hostname: "ilfoglio.it",         url: "https://www.ilfoglio.it",         kind: "NewsMediaOrganization" },
  { name: "Il Resto del Carlino", hostname: "ilrestodelcarlino.it", url: "https://www.ilrestodelcarlino.it", kind: "NewsMediaOrganization" },
  { name: "Corriere della Sera", hostname: "corriere.it",         url: "https://www.corriere.it",         kind: "NewsMediaOrganization" },
  { name: "La Repubblica",      hostname: "repubblica.it",       url: "https://www.repubblica.it",       kind: "NewsMediaOrganization" },
  { name: "La Stampa",          hostname: "lastampa.it",         url: "https://www.lastampa.it",         kind: "NewsMediaOrganization" },
  { name: "AgenSIR",            hostname: "agensir.it",          url: "https://www.agensir.it",          kind: "NewsMediaOrganization" },
  { name: "Vatican News",       hostname: "vaticannews.va",      url: "https://www.vaticannews.va",      kind: "NewsMediaOrganization" },
  { name: "L'Osservatore Romano", hostname: "osservatoreromano.va", url: "https://www.osservatoreromano.va", kind: "NewsMediaOrganization" },
  // Locali Reggio Emilia / Emilia-Romagna
  { name: "Reggionline",        hostname: "reggionline.com",     url: "https://www.reggionline.com",     kind: "NewsMediaOrganization" },
  { name: "TeleReggio",         hostname: "telereggio.it",       url: "https://www.telereggio.it",       kind: "NewsMediaOrganization" },
  { name: "ReggioSera",         hostname: "reggiosera.it",       url: "https://www.reggiosera.it",       kind: "NewsMediaOrganization" },
  { name: "Gazzetta di Reggio", hostname: "gazzettadireggio.it", url: "https://gazzettadireggio.gelocal.it", kind: "NewsMediaOrganization" },
  { name: "Gazzetta dell'Emilia", hostname: "gazzettadellemilia.it", url: "https://www.gazzettadellemilia.it", kind: "NewsMediaOrganization" },
  // Realta' ecclesiali / movimenti
  { name: "Diocesi di Reggio Emilia-Guastalla", hostname: "diocesi.re.it", url: "https://www.diocesi.re.it", kind: "Organization" },
  { name: "Comunione e Liberazione", hostname: "clonline.org",    url: "https://it.clonline.org",          kind: "Organization" },
];

/** Indice per ricerca veloce: hostname → publication. */
const PUBS_BY_HOSTNAME = new Map(KNOWN_PUBLICATIONS.map((p) => [p.hostname, p]));
/** Indice nome-normalizzato → publication. */
const PUBS_BY_NAME = new Map(
  KNOWN_PUBLICATIONS.map((p) => [p.name.toLowerCase().trim(), p]),
);

/** Estrae hostname senza www da una URL. Ritorna "" se URL non parsabile. */
function extractHostname(url: string | undefined | null): string {
  if (!url) return "";
  try {
    const u = new URL(url);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

/**
 * Risolve la {@code sourceOrganization} per l'Article.
 *   1. Match esatto su nome (lookup table) → entity completa con url + kind
 *   2. Match hostname di urlEsterna → idem
 *   3. Fallback: name-only (come prima del fix) o auto-derive da hostname
 *      (es. fonte="Sito X" + urlEsterna="https://sitox.it/articolo" →
 *      sourceOrganization{name:"Sito X", url:"https://sitox.it"})
 *   4. Niente fonte e niente urlEsterna → undefined (omessa)
 */
function buildSourceOrganization(
  fonte: string | null | undefined,
  urlEsterna: string | null | undefined,
): Record<string, unknown> | undefined {
  if (!fonte && !urlEsterna) return undefined;

  // 1) Match per nome
  if (fonte) {
    const byName = PUBS_BY_NAME.get(fonte.toLowerCase().trim());
    if (byName) {
      return {
        "@type": byName.kind,
        name: byName.name,
        url: byName.url,
      };
    }
  }

  // 2) Match per hostname della urlEsterna
  const hostname = extractHostname(urlEsterna);
  if (hostname) {
    const byHost = PUBS_BY_HOSTNAME.get(hostname);
    if (byHost) {
      return {
        "@type": byHost.kind,
        name: byHost.name,
        url: byHost.url,
      };
    }
    // 3a) Fallback auto-derive: usa il fonte se presente, altrimenti
    //     hostname formattato come name, e URL pari all'origin
    try {
      const u = new URL(urlEsterna!);
      return {
        "@type": "Organization",
        name: fonte || hostname,
        url: `${u.protocol}//${u.host}`,
      };
    } catch {
      // urlEsterna malformato → fallthrough al case name-only
    }
  }

  // 3b) Solo nome, niente URL derivabile
  if (fonte) {
    return {
      "@type": "Organization",
      name: fonte,
    };
  }
  return undefined;
}

// ─────────────────────────────────────────────────────────────────────
//  Article (per /approfondimenti/[slug])
// ─────────────────────────────────────────────────────────────────────

export interface ArticleInput {
  slug: string;
  titolo: string;
  descrizione?: string | null;
  contenuto?: string | null;
  /** Data articolo (ISO). */
  data: string;
  /** Autore/i — stringa libera, separata da virgole se piu' di uno. */
  autori?: string | null;
  /** Fonte originale (testata, organizzazione). */
  fonte?: string | null;
  /** URL immagine hero/featured. */
  imageUrl?: string | null;
  /** Slugs delle categorie associate (per articleSection). */
  categorySlugs?: string[];
  /** URL esterno se l'articolo punta a un'altra testata. */
  urlEsterna?: string | null;
}

/**
 * schema.org/Article — pagina dettaglio approfondimento.
 *
 * <p><strong>SEO-FIX (Google News eligibility):</strong> emettiamo
 * {@code @type: ["Article", "NewsArticle"]} (array di types — pattern
 * schema.org valido). NewsArticle e' il subtype che Google News
 * specificamente cerca per includere il dominio nel feed news.
 * Mantenere anche "Article" preserva la compatibilita' con tutti i
 * crawler che cercano genericamente Article (la maggioranza).</p>
 *
 * <p>Vincoli aggiuntivi per Google News rispetto ad Article generico:
 * <ul>
 *   <li>{@code dateline} (geographic origin del news) — Reggio Emilia</li>
 *   <li>{@code datePublished} ISO con timezone (gia' presente)</li>
 *   <li>{@code author} con name esplicito (gia' presente)</li>
 *   <li>{@code publisher} con logo (presente via @id Organization)</li>
 *   <li>{@code headline} max 110 char (gia' troncato)</li>
 * </ul>
 * Google verifichera' anche dal crawler reale se il contenuto e' news-like
 * (frequenza pubblicazione, struttura, originalita'). Non c'e' garanzia
 * di inclusione: di solito serve un sito che pubblica >5 articoli/settimana
 * di contenuto originale per essere considerato news-worthy.</p>
 */
export function buildArticle(a: ArticleInput) {
  const authors = (a.autori ?? "")
    .split(/[,;]/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((name) => ({ "@type": "Person", name }));

  // Heuristica wordCount: stima ~5 char/parola sul contenuto.
  const wordCount = a.contenuto
    ? Math.round(a.contenuto.replaceAll(/<[^>]+>/g, "").length / 5)
    : undefined;

  // Estratta la nested ternary (sonar:S3358) — preferiamo authors espliciti
  // dal campo {@code autori}; in mancanza usiamo {@code fonte} come
  // Organization (es. "Avvenire", "Tempi"); in totale fallback nessun author.
  let authorBlock: Record<string, unknown> | undefined;
  if (authors.length > 0) {
    authorBlock = { author: authors };
  } else if (a.fonte) {
    authorBlock = { author: { "@type": "Organization", name: a.fonte } };
  }

  return {
    "@context": "https://schema.org",
    // Doppio @type: il primo (Article) e' fallback universale, il secondo
    // (NewsArticle) e' il signal specifico a Google News.
    "@type": ["Article", "NewsArticle"],
    "@id": `${SITE_URL}/approfondimenti/${a.slug}#article`,
    // Dateline: indica dove e' stata "riportata" la news. Per il Centro
    // Pascal e' sempre Reggio Emilia (sede editoriale).
    dateline: "Reggio Emilia, Italia",
    headline: a.titolo.slice(0, 110), // Google limit
    ...(a.descrizione ? { description: a.descrizione } : {}),
    datePublished: a.data,
    dateModified: a.data,
    inLanguage: "it-IT",
    ...authorBlock,
    publisher: { "@id": `${SITE_URL}/#organization` },
    ...(a.imageUrl ? { image: [a.imageUrl] } : {}),
    ...(a.categorySlugs && a.categorySlugs.length > 0
      ? { articleSection: a.categorySlugs }
      : {}),
    // BUG-FIX sourceOrganization-enrichment:
    //   Pre-fix emettevamo solo {@code {"@type":"Organization", name}} —
    //   nessun URL, nessun tipo specifico (NewsMediaOrganization). Ora
    //   {@link buildSourceOrganization} fa lookup nella tabella delle
    //   testate ricorrenti (Tempi, Avvenire, Sussidiario, Foglio,
    //   Resto del Carlino, ...) e arricchisce con type + url ufficiale.
    //   Fallback: deriva url dall'hostname di urlEsterna. Trust signal
    //   molto piu' forte per Google + LLM crawler.
    ...(() => {
      // Placeholder media-only (media://<id>) NON è una fonte esterna reale:
      // non deve generare sourceOrganization/isBasedOn (darebbe un publisher
      // fittizio "media://..." e un isBasedOn non risolvibile).
      const externalSource = isMediaPlaceholderUrl(a.urlEsterna) ? null : a.urlEsterna;
      const so = buildSourceOrganization(a.fonte, externalSource);
      return so ? { sourceOrganization: so } : {};
    })(),
    ...(a.urlEsterna && !isMediaPlaceholderUrl(a.urlEsterna)
      ? {
          // Se l'articolo e' una citazione/sintesi di una fonte esterna,
          // dichiarariamo la URL originale con isBasedOn (segnale GEO importante).
          isBasedOn: a.urlEsterna,
        }
      : {}),
    ...(wordCount ? { wordCount } : {}),
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": `${SITE_URL}/approfondimenti/${a.slug}`,
    },
    url: `${SITE_URL}/approfondimenti/${a.slug}`,
  };
}

// ─────────────────────────────────────────────────────────────────────
//  VideoObject (per /video/[id])
// ─────────────────────────────────────────────────────────────────────

export interface VideoInput {
  videoId: string;
  title: string;
  description?: string;
  thumbnailUrl: string;
  embedUrl: string;
  watchUrl: string;
  /** ISO timestamp (YYYY-MM-DD o full ISO 8601).
   *  Opzionale lato signature ma SEMPRE emesso (fallback a {@link VIDEO_DATE_FALLBACK}).
   *  Google Search Console marca {@code uploadDate} come critical-required per
   *  l'indicizzazione VideoObject. */
  uploadDate?: string | null;
}

/** Fallback per VideoObject.uploadDate quando il caller non ha una data.
 *  Usato per video curati editorialmente di cui non sappiamo la data di
 *  pubblicazione YouTube originale — meglio una data plausibile (l'epoca
 *  del relaunch del sito) che il warning di SC.
 *
 *  <p>DEVE essere un ISO 8601 completo CON timezone: Google Search Console
 *  segnalava la vecchia forma date-only ("2024-01-01") come
 *  "uploadDate manca un fuso orario". Usiamo l'offset UTC esplicito.</p> */
export const VIDEO_DATE_FALLBACK = "2024-01-01T00:00:00+00:00";

/**
 * Normalizza un valore data qualsiasi (ISO, date-only, timestamp YouTube,
 * stringa potenzialmente malformata) in un ISO 8601 completo CON timezone
 * (UTC, suffisso "Z"), come richiesto da schema.org/VideoObject.uploadDate.
 *
 * <p>Risolve i 2 warning di Google Search Console sui Dati strutturati Video:
 *  <ul>
 *   <li><strong>"manca un fuso orario"</strong>: una data come "2024-01-01"
 *       non porta timezone → qui {@code toISOString()} emette sempre il
 *       suffisso "Z".</li>
 *   <li><strong>"valore datetime non valido"</strong>: input non parsabili
 *       venivano passati grezzi → qui validiamo con {@code Date} e in caso
 *       di parse fallito ripieghiamo sul {@link VIDEO_DATE_FALLBACK}.</li>
 *  </ul></p>
 */
function toIsoUploadDate(value?: string | null): string {
  if (value) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d.toISOString();
  }
  return VIDEO_DATE_FALLBACK;
}

/** schema.org/VideoObject — landing page per video YouTube.
 *
 *  <p><strong>BUG-FIX video-uploadDate</strong>: Google SC segnalava
 *  {@code uploadDate} come "missing critical field" sui VideoObject della
 *  home/event detail. Pre-fix il campo era spread condizionale → quando
 *  il caller non passava data, veniva omesso e Google rifiutava di
 *  indicizzare il video. Post-fix: {@code uploadDate} e' SEMPRE emesso
 *  con fallback {@link VIDEO_DATE_FALLBACK} se il caller non ha una data
 *  specifica. Meglio una data plausibile (epoca relaunch sito) che la
 *  perdita dell'indicizzazione.</p>
 */
export function buildVideoObject(v: VideoInput) {
  return {
    "@context": "https://schema.org",
    "@type": "VideoObject",
    "@id": `${SITE_URL}/video/${v.videoId}#video`,
    name: v.title,
    description: v.description || v.title,
    thumbnailUrl: [v.thumbnailUrl],
    embedUrl: v.embedUrl,
    contentUrl: v.watchUrl,
    // uploadDate SEMPRE presente, ISO 8601 completo CON timezone (vedi
    // toIsoUploadDate): required da Google per l'indicizzazione video e per
    // evitare i warning "manca un fuso orario" / "valore datetime non valido".
    uploadDate: toIsoUploadDate(v.uploadDate),
    publisher: { "@id": `${SITE_URL}/#organization` },
    url: `${SITE_URL}/video/${v.videoId}`,
    inLanguage: "it-IT",
  };
}

// ─────────────────────────────────────────────────────────────────────
//  Person + ProfilePage (per /eventi/relatore/[slug])
// ─────────────────────────────────────────────────────────────────────

export interface PersonInput {
  slug: string;
  name: string;
  bio?: string | null;
  /** URL assoluta dell'avatar/foto (gia' risolta dal media resolver). */
  imageUrl?: string | null;
  /** URL "stessa persona" su altri siti — Wikipedia, profili social,
   *  pagine universita'. Forte signal di trust E-E-A-T. */
  sameAs?: string[];
  /** Numero di eventi nel sito in cui ha partecipato (informational). */
  eventCount?: number;
  /**
   * Lista di topic su cui il relatore e' competente.
   * Schema.org/Person.knowsAbout — Google + LLM usano per costruire
   * la knowledge entity "questa persona parla di X, Y, Z". Tipicamente
   * derivati dalle categorie degli eventi che ha tenuto sul sito.
   */
  knowsAbout?: string[];
}

/**
 * schema.org/Person + ProfilePage — per la pagina hub di un relatore.
 *
 * <p>Strategia "@graph": emettiamo sia la {@code Person} (l'entita') sia
 * la {@code ProfilePage} (il documento web che la descrive). Google e gli
 * LLM costruiscono la knowledge entity in modo piu' affidabile quando
 * vedono entrambe le risorse linkate fra loro.</p>
 *
 * <p>{@code affiliation} → Organization Centro Culturale (linka per
 * @id, no duplicazione dati). {@code workLocation} = Reggio Emilia
 * (signal local SEO che concatena la persona alla citta').</p>
 */
export function buildPersonProfile(p: PersonInput) {
  const personId = `${SITE_URL}/eventi/relatore/${p.slug}#person`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Person",
        "@id": personId,
        name: p.name,
        url: `${SITE_URL}/eventi/relatore/${p.slug}`,
        ...(p.imageUrl ? { image: p.imageUrl } : {}),
        ...(p.bio ? { description: p.bio.slice(0, 500) } : {}),
        ...(p.sameAs && p.sameAs.length > 0 ? { sameAs: p.sameAs } : {}),
        ...(p.knowsAbout && p.knowsAbout.length > 0 ? { knowsAbout: p.knowsAbout } : {}),
        affiliation: { "@id": `${SITE_URL}/#organization` },
        workLocation: {
          "@type": "Place",
          name: "Reggio Emilia",
          address: {
            "@type": "PostalAddress",
            addressLocality: "Reggio Emilia",
            addressCountry: "IT",
          },
        },
      },
      {
        "@type": "ProfilePage",
        "@id": `${SITE_URL}/eventi/relatore/${p.slug}#webpage`,
        url: `${SITE_URL}/eventi/relatore/${p.slug}`,
        name: `${p.name} — Relatore al Centro Culturale Blaise Pascal di Reggio Emilia`,
        ...(p.bio ? { description: p.bio.slice(0, 200) } : {}),
        mainEntity: { "@id": personId },
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": personId },
      },
    ],
  };
}

// ─────────────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────────────
//  BreadcrumbList (usabile su qualunque pagina)
// ─────────────────────────────────────────────────────────────────────

export interface BreadcrumbItem {
  name: string;
  /** Path relativo (es. "/eventi") o URL assoluta. */
  url: string;
}

/** schema.org/BreadcrumbList — naviga contesto e migliora rich result. */
export function buildBreadcrumbList(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url.startsWith("http") ? it.url : `${SITE_URL}${it.url}`,
    })),
  };
}
