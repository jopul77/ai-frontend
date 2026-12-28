import type { Metadata } from "next";
import Image from "next/image";
import { Inter } from "next/font/google";
import { ApprofondimentiDropdown } from "@/components/ApprofondimentiDropdown";
import { api } from "@/lib/api";
import "./globals.css";
import { Providers } from "@/components/Providers";
import JsonLd from "@/components/JsonLd";
import IubendaCookieBanner from "@/components/IubendaCookieBanner";
import { buildRootGraph } from "@/lib/structured-data";
import { getSiteProfile } from "@/lib/site";
import { themeOf } from "@/lib/theme";
import { ConsigliereShell } from "@/themes/consigliere/Shell";

/**
 * Perf-FIX (Lighthouse "Richieste di blocco del rendering" — 1630 ms savings):
 * Pre-fix il <link href="fonts.googleapis.com/css2?family=Inter..."> nel
 * <head> era render-blocking — il browser non poteva iniziare a renderizzare
 * finche' non scaricava il CSS dei font + i 2 preconnect a fonts.google.
 *
 * next/font/google scarica il font al BUILD TIME, lo self-hosta in /static,
 * inline il @font-face nel CSS critico e applica font-display: swap. Risultati:
 * (a) zero requests a fonts.google a runtime → niente preconnect, niente CSS
 *     esterno bloccante, niente connection setup TLS verso Google;
 * (b) FCP/LCP migliorano nettamente in cold-load 4G;
 * (c) niente FOIT/FOUT visibile perche' il font e' nel critical CSS.
 *
 * font-family viene applicato via {@code inter.variable} sulla classe del
 * <html> + esposto come CSS variable {@code --font-inter}: Tailwind lo legge
 * via {@code fontFamily.sans} in tailwind.config.ts (gia' presente).
 */
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700", "800", "900"],
  variable: "--font-inter",
});

const DEFAULT_METADATA: Metadata = {
  title: {
    default: "Centro Culturale Blaise Pascal - Reggio Emilia",
    template: "%s — CC Blaise Pascal",
  },
  description:
    "Il Centro Culturale Blaise Pascal APS nasce a Reggio Emilia nel 1986 dall'amicizia di persone che vogliono dare un giudizio originale, profondo e vero su tutta la realtà.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    title: "Centro Culturale Blaise Pascal — Reggio Emilia",
    description:
      "Dal 1986, un luogo dove cultura, fede e ragione si incontrano. Conferenze, incontri e approfondimenti a Reggio Emilia.",
    url: "https://ccpascal.it",
    siteName: "Centro Culturale Blaise Pascal",
    locale: "it_IT",
    type: "website",
    images: [
      {
        url: "/hero-apertura.jpg",
        width: 1200,
        height: 630,
        alt: "Centro Culturale Blaise Pascal",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Centro Culturale Blaise Pascal — Reggio Emilia",
    description:
      "Dal 1986, un luogo dove cultura, fede e ragione si incontrano.",
    images: ["/hero-apertura.jpg"],
  },
  metadataBase: new URL("https://ccpascal.it"),
  // SEO-FIX Google Discover (prerequisito tecnico):
  //   Discover seleziona articoli con large preview image. Default di Google
  //   e' {@code max-image-preview:standard} → preview piccola → ESCLUSO da
  //   Discover. Impostando {@code large} diamo a Google il permesso di usare
  //   immagini grandi nei preview, prerequisito tecnico OBBLIGATORIO per
  //   l'inclusione in Discover. {@code max-snippet:-1} + {@code max-video-preview:-1}
  //   levano ulteriori cap sulla lunghezza dello snippet e durata preview video.
  //   Vedi: https://developers.google.com/search/docs/appearance/google-discover
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
    "max-snippet": -1,
    "max-video-preview": -1,
  },
  alternates: {
    // NIENTE canonical site-wide qui. In Next.js i campi `alternates` del
    // root layout vengono EREDITATI da ogni pagina che non definisce il
    // proprio canonical: un `canonical: "/"` qui faceva emettere
    // <link rel="canonical" href="https://ccpascal.it/"> su TUTTE le pagine
    // prive di canonical proprio (chi-siamo, contatti, privacy, cookie,
    // sostienici, /[slug], /video/[id], ...) → Google le vedeva come
    // duplicati della homepage ("Pagina duplicata senza URL canonico
    // selezionato dall'utente"). Il canonical della home "/" e' impostato
    // localmente in app/page.tsx; ogni altra pagina si auto-canonicalizza.
    // Site-wide alternate types: feed reader (Feedly, NetNewsWire) e
    // crawler LLM (Perplexity, Claude Web) li scoprono da ogni pagina
    // via <link rel="alternate"> nel <head>.
    types: {
      "application/atom+xml": "/feed.xml",
      "text/markdown": "/llms.txt",
    },
  },
};

/**
 * I metadati seguono il tema: quello storico usa i valori fissi qui sopra,
 * gli altri prendono nome e descrizione dal profilo del sito.
 */
export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteProfile();
  if (themeOf(site) === "default") return DEFAULT_METADATA;
  const nome = site.name || "Sito";
  const base = process.env.SITE_URL || process.env.AUTH_URL;
  return {
    title: { default: nome, template: `%s — ${nome}` },
    description: site.description || undefined,
    ...(base ? { metadataBase: new URL(base) } : {}),
    // Icona del tema: senza, il browser ripiega su /favicon.ico, che è del sito storico.
    icons: {
      icon: [{ url: "/tema-consigliere/icona.svg", type: "image/svg+xml" }],
      shortcut: "/tema-consigliere/icona.svg",
      apple: "/tema-consigliere/icona-180.png",
    },
    openGraph: { title: nome, description: site.description || undefined, siteName: nome, locale: "it_IT", type: "website" },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const site = await getSiteProfile();
  if (themeOf(site) === "consigliere") {
    return (
      <html lang={site.language || "it"} className={inter.variable}>
        {/* Nessun banner o informativa del sito storico: ogni sito collega il proprio.
            Il carattere di base serve all'area admin; il tema imposta i propri. */}
        <body className="min-h-dvh bg-white text-neutral-900 antialiased font-sans">
          <Providers>
            <ConsigliereShell site={site}>{children}</ConsigliereShell>
          </Providers>
        </body>
      </html>
    );
  }

  // Fetch categorie server-side per il dropdown nav
  let navCategories: Awaited<ReturnType<typeof api.categories.list>> = [];
  try {
    const all = await api.categories.list();
    navCategories = all.filter((c) => c.slug !== "approfondimenti");
  } catch {
    navCategories = [];
  }
  return (
    <html lang="it" className={inter.variable}>
      <head>
        {/* Config RUNTIME → client: host pubblico del backend media.
            Letta server-side da PUBLIC_MEDIA_BASE_URL (env runtime, NON cotta a
            build-time) e usata da lib/media-url.ts nel browser. Una sola immagine
            frontend serve i media dal backend dello stack corrente cambiando solo
            questo env. Se NON impostato → media-url ripiega su NEXT_PUBLIC_API_URL
            (comportamento invariato). IMPORTANTE: su Quarkus LASCIARE NON
            impostato; su Spring impostare l'host .cloud del backend Spring. */}
        <script
          id="public-media-base"
          dangerouslySetInnerHTML={{
            __html: `window.__PUBLIC_MEDIA_BASE__=${JSON.stringify(
              process.env.PUBLIC_MEDIA_BASE_URL ?? "",
            )};`,
          }}
        />
        {/* Perf-FIX (render-blocking 1630ms): rimossi <link rel="preconnect">
            a fonts.googleapis/fonts.gstatic e il <link rel="stylesheet"> al CSS
            di Google Fonts. Inter ora arriva via next/font (self-hosted,
            preload automatico, niente connection setup esterno).
            Bonus: i 2 preconnect rimossi avvicinano la pagina al limite di 4
            consigliato da Lighthouse. */}
        {/* SEO / GEO — Organization + WebSite top-level JSON-LD.
            Da' a Google e agli LLM (ChatGPT Search, Perplexity, Claude,
            Gemini) la knowledge-graph identity del sito: nome, logo,
            indirizzo, contatti, social. Vedi {@code lib/structured-data.ts}. */}
        <JsonLd data={buildRootGraph()} id="ld-root" />
        {/* Iubenda Cookie Solution — banner GDPR cookie consent. No-op se
            NEXT_PUBLIC_IUBENDA_COOKIE_SOLUTION non e' "true". Vedi
            IubendaCookieBanner.tsx per dettagli. */}
        <IubendaCookieBanner />
      </head>
      <body className="min-h-dvh bg-white text-neutral-900 antialiased font-sans">
      <Providers>
        {/* ── Top bar (info rapide) ───────────────── */}
        <div className="bg-[#1a3a5c] text-white/80 text-xs hidden sm:block">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-1.5 flex items-center justify-between">
            <span>Reggio Emilia &mdash; dal 1986</span>
            <div className="flex items-center gap-4">
              <a href="mailto:centroculturalepascal@gmail.com" className="hover:text-white transition-colors">
                centroculturalepascal@gmail.com
              </a>
              <a
                href="/sostienici"
                className="bg-white/15 hover:bg-white/25 px-3 py-0.5 rounded text-white font-semibold tracking-wide transition-colors"
              >
                SOSTIENICI
              </a>
            </div>
          </div>
        </div>


        {/* ── Header principale ───────────────────── */}
        <header className="bg-white border-b border-neutral-200 sticky top-0 z-50 shadow-sm">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3 flex items-center justify-between">
            <a href="/" className="flex items-center gap-3 shrink-0">
              {/* Logo header: priority=true perche' above-the-fold su ogni
                  pagina e candidate LCP comune. Dim fissi 240x64 — il
                  CSS h-14/sm:h-16 sovrascrive per il render finale ma le
                  dim esplicite eliminano CLS e permettono lazy-decode hint. */}
              <Image
                src="/logo.png"
                alt="Centro Culturale Blaise Pascal"
                width={240}
                height={64}
                priority
                className="h-14 sm:h-16 w-auto"
              />
              <div className="hidden md:block leading-tight">
                <span className="font-semibold text-[#1a3a5c] text-[10px] uppercase tracking-[0.15em]">
                  Centro Culturale
                </span>
                <br />
                <span className="font-bold text-[#1a3a5c] text-lg uppercase tracking-wide">
                  Blaise Pascal
                </span>
              </div>
            </a>

            {/* Nav desktop */}
            <nav className="hidden md:flex items-center gap-0.5 text-[13px] font-semibold uppercase tracking-wide">
              <a href="/" className="px-3 py-2 text-[#1a3a5c] hover:text-[#4a90c4] transition-colors relative after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2px] after:bg-[#4a90c4] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:origin-left">
                Home
              </a>
              <a href="/chi-siamo" className="px-3 py-2 text-[#1a3a5c] hover:text-[#4a90c4] transition-colors relative after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2px] after:bg-[#4a90c4] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:origin-left">
                Chi siamo
              </a>
              <a href="/eventi" className="px-3 py-2 text-[#1a3a5c] hover:text-[#4a90c4] transition-colors relative after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2px] after:bg-[#4a90c4] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:origin-left">
                Eventi
              </a>
              <ApprofondimentiDropdown categories={navCategories} />
              <a href="/contatti" className="px-3 py-2 text-[#1a3a5c] hover:text-[#4a90c4] transition-colors relative after:absolute after:bottom-0 after:left-3 after:right-3 after:h-[2px] after:bg-[#4a90c4] after:scale-x-0 hover:after:scale-x-100 after:transition-transform after:origin-left">
                Contatti
              </a>
              <a
                href="/sostienici"
                className="ml-3 bg-[#1a3a5c] text-white px-4 py-2 rounded-md hover:bg-[#2a5a8c] transition-colors text-xs"
              >
                Sostienici
              </a>
            </nav>

            {/* Hamburger mobile */}
            <details className="md:hidden relative">
              <summary
                className="list-none cursor-pointer p-2 rounded hover:bg-neutral-100"
                aria-label="Apri menu di navigazione"
                title="Menu"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </summary>
              <nav className="absolute right-0 top-full mt-2 w-56 bg-white rounded-lg shadow-lg border border-neutral-200 py-2 z-50">
                <a href="/" className="block px-4 py-2.5 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50">Home</a>
                <a href="/chi-siamo" className="block px-4 py-2.5 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50">Chi siamo</a>
                <a href="/eventi" className="block px-4 py-2.5 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50">Eventi</a>
                <ApprofondimentiDropdown mobile categories={navCategories} />
                <a href="/contatti" className="block px-4 py-2.5 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50">Contatti</a>
                <div className="border-t border-neutral-100 mt-1 pt-1">
                  <a href="/sostienici" className="block px-4 py-2.5 text-sm font-bold text-[#1a3a5c] hover:bg-neutral-50">Sostienici</a>
                </div>
              </nav>
            </details>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-10">{children}</main>

        {/* ── Footer ──────────────────────────────── */}
        <footer className="bg-[#1a3a5c] text-white mt-16">
          {/* Fascia superiore */}
          <div className="border-b border-white/10">
            <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
                {/* Colonna 1: Brand */}
                <div>
                  <div className="flex items-center gap-3 mb-4">
                    <div className="bg-white rounded-lg p-2 shrink-0">
                      {/* Logo footer: no priority (lazy ok, sotto-fold). Dim
                          esplicite per CLS-zero. alt vuoto perche' decorativo
                          (il brand name e' gia' nel testo accanto). */}
                      <Image
                        src="/logo.png"
                        alt=""
                        width={120}
                        height={56}
                        className="h-14 w-auto"
                      />
                    </div>
                    <div className="text-sm leading-tight">
                      <strong className="block">Centro Culturale</strong>
                      <strong className="text-lg">Blaise Pascal</strong>
                    </div>
                  </div>
                  <p className="text-sm text-white/70 leading-relaxed">
                    Dal 1986, un luogo dove cultura, fede e ragione si incontrano per dare un giudizio originale sulla realtà.
                  </p>
                </div>

                {/* Colonna 2: Link rapidi */}
                <div>
                  {/* A11y: text-white/50 → text-white/70 (WCAG AA su bg-[#1a3a5c]) */}
                  <h2 className="text-xs font-bold uppercase tracking-[0.15em] mb-4 text-white/70">Navigazione</h2>
                  <ul className="space-y-2 text-sm text-white/80">
                    <li><a href="/chi-siamo" className="hover:text-white transition-colors">Chi siamo</a></li>
                    <li><a href="/eventi" className="hover:text-white transition-colors">Eventi</a></li>
                    <li><a href="/approfondimenti" className="hover:text-white transition-colors">Approfondimenti</a></li>
                    <li><a href="/contatti" className="hover:text-white transition-colors">Contatti</a></li>
                    <li><a href="/sostienici" className="hover:text-white transition-colors">Sostienici</a></li>
                  </ul>
                </div>

                {/* Colonna 3: Contatti */}
                <div>
                  {/* A11y: text-white/50 → text-white/70 (WCAG AA su bg-[#1a3a5c]) */}
                  <h2 className="text-xs font-bold uppercase tracking-[0.15em] mb-4 text-white/70">Contatti</h2>
                  <ul className="space-y-2 text-sm text-white/80">
                    <li>Via Martiri di Cervarolo 74/3</li>
                    <li>42122 Reggio Emilia</li>
                    <li>
                      <a href="tel:+393534551422" className="hover:text-white transition-colors">
                        353 4551422
                      </a>
                    </li>
                    <li>
                      <a href="mailto:centroculturalepascal@gmail.com" className="hover:text-white transition-colors">
                        centroculturalepascal@gmail.com
                      </a>
                    </li>
                    {/* A11y-FIX (Lighthouse contrasto): text-white/50 ~3.3:1 su bg-[#1a3a5c] non passa AA per testo 12px.
                        text-white/70 sale a ~4.5:1, sufficiente per testo normale. */}
                    <li className="text-white/70 text-xs pt-1">
                      C.F. 91010820354
                    </li>
                  </ul>
                </div>

                {/* Colonna 4: Social & Link utili */}
                <div>
                  {/* A11y: text-white/50 → text-white/70 (WCAG AA su bg-[#1a3a5c]) */}
                  <h2 className="text-xs font-bold uppercase tracking-[0.15em] mb-4 text-white/70">Seguici</h2>
                  <div className="flex gap-3 mb-4">
                    <a
                      href="https://www.facebook.com/centroculturaleblaisepascal"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Facebook"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                      </svg>
                    </a>
                    <a
                      href="https://www.youtube.com/@ccpascalre"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="YouTube"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                      </svg>
                    </a>
                    <a
                      href="https://www.instagram.com/ccpascal"
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="Instagram"
                      className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"
                    >
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
                      </svg>
                    </a>
                  </div>
                  {/* A11y: text-white/50 → text-white/70 (WCAG AA su bg-[#1a3a5c]) */}
                  <h2 className="text-xs font-bold uppercase tracking-[0.15em] mb-3 mt-6 text-white/70">Link utili</h2>
                  <ul className="space-y-1.5 text-sm text-white/80">
                    <li>
                      <a href="https://www.centriculturali.org" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                        AIC &mdash; Associazione Italiana Centri Culturali
                      </a>
                    </li>
                    <li>
                      <a href="https://www.meetingrimini.org" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                        Meeting per l&apos;amicizia tra i popoli
                      </a>
                    </li>
                    <li>
                      <a href="https://it.clonline.org" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                        Comunione e Liberazione
                      </a>
                    </li>
                    <li>
                      <a href="https://www.diocesi.re.it" target="_blank" rel="noopener noreferrer" className="hover:text-white transition-colors">
                        Diocesi Reggio Emilia
                      </a>
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4">
            {/* A11y: text-white/50 → text-white/70 copyright (WCAG AA su bg-[#1a3a5c]) */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/70">
              <span>&copy; {new Date().getFullYear()} Centro Culturale Blaise Pascal APS &mdash; Reggio Emilia</span>
              <span>
                <a href="/privacy" className="hover:text-white/80 transition-colors">Privacy</a>
                {" "}&middot;{" "}
                <a href="/cookie" className="hover:text-white/80 transition-colors">Cookie</a>
              </span>
            </div>
          </div>
        </footer>
      </Providers>
      </body>
    </html>
  );
}
