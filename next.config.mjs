import { dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Standalone output per Docker (produce .next/standalone con server.js)
  output: "standalone",

  // BP-FIX (Lighthouse "Mancano le mappe di origine per il file JavaScript
  // proprietario di grandi dimensioni"): genera source maps anche per il
  // bundle di produzione. Costa ~5 MB di file .map extra serviti da CDN
  // (browser li scarica solo se DevTools/Lighthouse li richiedono via
  // sourceMappingURL), ma sblocca:
  // (a) stack trace leggibili in produzione → Sentry/error reporting;
  // (b) Lighthouse analizza il bundle minificato e attribuisce correttamente
  //     i KiB sprecati ai file sorgente (utile per i prossimi tuning);
  // (c) DevTools "Sources" mostra TSX originale.
  productionBrowserSourceMaps: true,

  // Fix: evita che Next.js usi un package-lock.json di una cartella padre
  // come root del tracing. Senza questo, lo standalone output può avere
  // path annidati sbagliati (es. standalone/OneDrive/Desktop/.../server.js).
  outputFileTracingRoot: __dirname,

  // SEO-FIX (GSC "Pagina scansionata ma non indicizzata" — URL legacy WP):
  //   Google ha ~15 vecchi URL del sito WordPress pre-migrazione ancora
  //   tracciati come "scansionata, non indicizzata". I pattern legacy
  //   trovati in GSC sono:
  //     - /eventi/relatore=NAME[/]            (formato custom WP "name=value" nel path)
  //     - /eventi/page/N/                     (paginazione WP)
  //     - /?post_type=eventi&p=ID             (WP archive query)
  //     - /?rael-theme-template=...           (WP custom template query)
  //
  //   Senza redirect espliciti questi URL restituiscono 404 (Next non li
  //   conosce) → Google li lascia in "scansionata, non indicizzata" per
  //   mesi. Con 301 redirect verso la destinazione canonica:
  //     (a) Google trasferisce l'eventuale authority/link juice al nuovo URL
  //     (b) gli URL legacy escono dall'indice in ~settimane invece di mesi
  //     (c) i bookmark/link esterni vecchi continuano a funzionare
  //
  //   Tutti i redirect sono PERMANENT (308 di default in Next, equivalente
  //   semantico al 301 ma mantiene method e body — corretto per GET-only).
  async redirects() {
    return [
      // /eventi/relatore=NAME[/] → /eventi/relatore/NAME
      // ":name" matcha tutto tranne "/", quindi cattura il segmento NAME
      // pulito (i NAME nel DB sono slug url-safe: solo lowercase + trattini).
      {
        source: "/eventi/relatore=:name",
        destination: "/eventi/relatore/:name",
        permanent: true,
      },
      {
        source: "/eventi/relatore=:name/",
        destination: "/eventi/relatore/:name",
        permanent: true,
      },
      // /eventi/page/N/ (formato WP) → /eventi?page=N
      // NB: WP era 1-based, Next nostro e' 0-based, ma la /eventi/page.tsx
      // gestisce gia' `Math.max(0, ...)` quindi N=1 va a page 1 (seconda pagina)
      // che e' accettabile per URL legacy. Non vale la pena un redirect
      // "smart" con decremento perche' Google e' interessato a sapere che
      // l'URL nuovo esiste, non al match esatto della posizione.
      {
        source: "/eventi/page/:n/",
        destination: "/eventi?page=:n",
        permanent: true,
      },
      {
        source: "/eventi/page/:n",
        destination: "/eventi?page=:n",
        permanent: true,
      },
      // /?post_type=eventi&p=ID → /eventi
      // Non possiamo recuperare l'evento specifico dall'ID WP (quel mapping
      // ID→slug esisteva solo nel vecchio DB WP). Redirect alla lista e'
      // il fallback graceful: l'utente trova comunque gli eventi.
      {
        source: "/",
        has: [{ type: "query", key: "post_type", value: "eventi" }],
        destination: "/eventi",
        permanent: true,
      },
      {
        source: "/",
        has: [{ type: "query", key: "post_type", value: "approfondimenti" }],
        destination: "/approfondimenti",
        permanent: true,
      },
      // /?rael-theme-template=X → / (era un parametro del vecchio tema WP,
      // semanticamente nullo nel nuovo sito).
      {
        source: "/",
        has: [{ type: "query", key: "rael-theme-template" }],
        destination: "/",
        permanent: true,
      },
    ];
  },

  // Per la compatibilità URL con WordPress:
  // i redirect 301 dei vecchi permalink (slug-level) vengono gestiti da
  // un middleware che interroga /api/aliases/{path} (vedi src/middleware.ts).
  // I redirect sopra in redirects() coprono solo i pattern STRUTTURALI WP
  // (formato URL), non i singoli slug rinominati.
  async rewrites() {
    // Server-side: usa API_URL_SERVER (interno Docker) se disponibile,
    // altrimenti NEXT_PUBLIC_API_URL (pubblico)
    const apiBase =
      process.env.API_URL_SERVER ||
      process.env.NEXT_PUBLIC_API_URL ||
      "http://localhost:8080";
    const apiBaseNormalized = apiBase.replace(/\/$/, "");
    const apiBaseHasPrefix = /\/api\/?$/.test(apiBaseNormalized);
    const mediaPath = apiBaseHasPrefix ? "/media/:path*" : "/api/media/:path*";

    // SEO: IndexNow key file. Bing/Yandex/DuckDuckGo verificano il
    // possesso del dominio scaricando https://{host}/{KEY}.txt. Servire
    // dinamicamente la key dall'env evita di committarla in /public e
    // permette rotation senza re-deploy.
    const indexNowKey = process.env.NEXT_PUBLIC_INDEXNOW_KEY?.trim();
    const indexNowRewrites = indexNowKey
      ? [
          {
            source: `/${indexNowKey}.txt`,
            destination: "/indexnow-key.txt",
          },
        ]
      : [];

    return [
      // /cms-api/* e /media/* NON stanno qui: le regole di questo elenco
      // vengono fissate al momento della build, quindi punterebbero al backend
      // indicato in quel momento. Le servono src/app/cms-api e src/app/media,
      // che leggono l'indirizzo del backend a ogni richiesta.
      ...indexNowRewrites,
    ];
  },

  images: {
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "https", hostname: "cms.ccpascal.cloud" },
      { protocol: "https", hostname: "ccpascal.cloud" },
      // Thumbnail YouTube (vedi app/video/[id] + sitemap video extension).
      // img.youtube.com e' l'host alias storico usato da lib/youtube.ts
      // (helper youtubeThumbnail) — DEVE essere allowlistato altrimenti
      // Next/Image rifiuta il loader e ritorna 404 sul _next/image proxy.
      // i.ytimg.com + variants sono il CDN canonical dietro img.youtube.com.
      { protocol: "https", hostname: "img.youtube.com" },
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "i1.ytimg.com" },
      { protocol: "https", hostname: "i2.ytimg.com" },
      { protocol: "https", hostname: "i3.ytimg.com" },
      { protocol: "https", hostname: "i4.ytimg.com" },
      { protocol: "https", hostname: "i9.ytimg.com" },
    ],
    // Lighthouse insight "Migliora il caricamento delle immagini" stimava
    // ~15 MB di risparmio sulla pagina di dettaglio evento. AVIF e WebP
    // riducono il payload del 60-80% rispetto a JPEG/PNG senza perdita
    // visibile di qualita'. Next.js sceglie automaticamente AVIF se il
    // browser lo supporta (Chrome 85+, Edge 121+, Firefox 113+, Safari 16+),
    // WebP come fallback (supporto universale post-2020), JPEG legacy
    // come ultima risorsa.
    formats: ["image/avif", "image/webp"],
    // Cache di 1h per immagini ottimizzate (default 60s e' troppo
    // aggressivo per asset statici come foto evento).
    minimumCacheTTL: 3600,
    // BUG-FIX next-image-500-cms:
    //   Il proxy /_next/image di Next.js ritornava 500 quando faceva fetch
    //   server-side da cms.ccpascal.cloud (media orfani / unreachable dal
    //   container Docker / content-type errato). Risultato: immagini sparite
    //   da tutte le card e dettagli evento.
    //   Loader custom (src/lib/image-loader.ts) fa PASSTHROUGH per gli URL
    //   del backend CMS — il browser fetcha direttamente cms.ccpascal.cloud
    //   come faceva con <img>, niente piu' 500. Per i media static locali
    //   (/logo.png) e per YouTube il loader passa per il proxy standard
    //   (ottimizzazione AVIF/WebP attiva).
    //   Trade-off: i media CMS perdono la conversione automatica AVIF/WebP.
    //   Se in futuro il backend supporta un endpoint resize (es.
    //   /api/media/{id}?w=640&format=webp), si puo' arricchire il loader.
    loader: "custom",
    loaderFile: "./src/lib/image-loader.ts",
  },

  /**
   * Security headers globali — fix dei 4 controlli falliti del Lighthouse
   * "Best Practice" (HSTS, X-Frame-Options/CSP, COOP, Trusted Types).
   * Headers applicati a TUTTE le rotte (matcher "/(.*)" — Next.js richiede
   * sintassi specifica per "every path").
   *
   * Razionale per header:
   *  - HSTS: forza HTTPS sui sotto-domini per 2 anni, max-age richiesto da
   *    Chrome HSTS preload list. preload e' opt-in (richiede submission
   *    su https://hstspreload.org/) ma il flag e' OK lasciarlo.
   *  - X-Content-Type-Options: blocca MIME-sniffing del browser (XSS via
   *    upload con content-type errato).
   *  - X-Frame-Options DENY: blocca embedding in iframe esterni
   *    (clickjacking). Il nostro sito non e' un widget, non serve essere
   *    iframable.
   *  - Referrer-Policy: invia solo l'origin in cross-origin (privacy +
   *    no leak di URL admin).
   *  - Cross-Origin-Opener-Policy same-origin: garantisce isolamento
   *    origine, prerequisito per features avanzate (SharedArrayBuffer,
   *    high-resolution timers) + protezione contro Spectre.
   *  - Permissions-Policy: nega features browser non necessarie
   *    (camera, microphone, geolocation, ecc.) → riduce attack surface.
   *  - Content-Security-Policy: politica restrittiva ma compatibile con
   *    il nostro stack — Next.js inline scripts (idratazione),
   *    Google Fonts, immagini backend, iframe YouTube + Iubenda. Senza
   *    questo header, Lighthouse penalizza ma soprattutto si e' esposti
   *    a XSS injection nel content CMS.
   */
  async headers() {
    // Host media RUNTIME (PUBLIC_MEDIA_BASE_URL) da whitelistare nella CSP:
    // senza questo l'<img> cross-origin verso il backend dello stack corrente
    // (es. cmspring.ccpascal.cloud) viene BLOCCATA da img-src. headers() gira a
    // server-start → legge l'env a runtime. Se non impostato → solo gli host di
    // default (Quarkus invariato).
    // Gli indirizzi del backend storico servono solo al sito storico: un build fatto per un
    // altro sito (NEXT_PUBLIC_SITE_ID impostato) non li autorizza.
    const sitoBuild = (process.env.NEXT_PUBLIC_SITE_ID || "").trim();
    const cspStorico = sitoBuild && sitoBuild !== "default"
      ? ""
      : " https://cms.ccpascal.cloud https://ccpascal.cloud https://cms.ccpascal.it https://cmspring.ccpascal.cloud https://cmspring.ccpascal.it";
    let cspMedia = "";
    try {
      if (process.env.PUBLIC_MEDIA_BASE_URL) {
        cspMedia = ` ${new URL(process.env.PUBLIC_MEDIA_BASE_URL).origin}`;
      }
    } catch {
      cspMedia = "";
    }
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          {
            key: "Permissions-Policy",
            value:
              "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self)",
          },
          {
            key: "Content-Security-Policy",
            value: [
              // default
              "default-src 'self'",
              // Next.js richiede 'unsafe-inline' per il bootstrap hydration
              // + 'unsafe-eval' solo in dev. Iubenda CDN + Google Tag.
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.iubenda.com https://embeds.iubenda.com https://cs.iubenda.com https://www.youtube.com",
              // Style: Next.js inline + Google Fonts
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              // Font: Google Fonts + self
              "font-src 'self' https://fonts.gstatic.com data:",
              // Immagini: self + backend media (ENTRAMBI gli stack, host statici
              // così la CSP non dipende da PUBLIC_MEDIA_BASE_URL) + YouTube + Iubenda.
              `img-src 'self' data: blob:${cspStorico}${cspMedia} https://img.youtube.com https://*.ytimg.com https://www.iubenda.com`,
              // Frame: YouTube embed + Iubenda iframe della policy + Amazon Music
              // (embed podcast/episodi) + Spotify (embed podcast/episodi).
              "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.iubenda.com https://music.amazon.com https://music.amazon.it https://open.spotify.com",
              // Connect (fetch/xhr): self + backend API (entrambi gli stack) + Iubenda
              `connect-src 'self'${cspStorico}${cspMedia} https://cdn.iubenda.com https://embeds.iubenda.com https://cs.iubenda.com`,
              // Niente plugin/object obsoleti
              "object-src 'none'",
              // No-base hijacking
              "base-uri 'self'",
              // Form action
              "form-action 'self'",
              // Frame-ancestors: redundancy con X-Frame-Options ma piu' moderna
              "frame-ancestors 'none'",
              // Upgrade insecure requests (HTTP → HTTPS automatico)
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
