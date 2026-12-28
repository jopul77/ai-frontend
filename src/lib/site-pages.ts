/**
 * Definizione centralizzata delle pagine del sito.
 *
 * Queste sono le pagine fisse visibili nel sito, ognuna con una route
 * Next.js dedicata. Il contenuto è editabile tramite il Page Builder
 * nell'admin e viene salvato/caricato dall'API Pages.
 */

export interface SitePage {
  /** Slug univoco — corrisponde allo slug nell'API Pages */
  slug: string;
  /** Nome visualizzato nell'admin */
  title: string;
  /** Breve descrizione per l'admin */
  description: string;
  /** Route pubblica */
  route: string;
  /** Emoji icona */
  icon: string;
}

export const SITE_PAGES: SitePage[] = [
  {
    slug: "homepage",
    title: "Homepage",
    description: "Pagina principale del sito con citazione, chi siamo, 5×1000 e social",
    route: "/",
    icon: "🏠",
  },
  {
    slug: "chi-siamo",
    title: "Chi siamo",
    description: "Storia e missione del Centro Culturale",
    route: "/chi-siamo",
    icon: "👥",
  },
  {
    slug: "contatti",
    title: "Contatti",
    description: "Sede, email, telefono, social e mappa",
    route: "/contatti",
    icon: "📧",
  },
  {
    slug: "sostienici",
    title: "Sostienici",
    description: "5×1000, donazioni e come contribuire",
    route: "/sostienici",
    icon: "❤️",
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    description: "Informativa sulla privacy",
    route: "/privacy",
    icon: "🔒",
  },
  {
    slug: "cookie-policy",
    title: "Cookie Policy",
    description: "Informativa sull'utilizzo dei cookie",
    route: "/cookie",
    icon: "🍪",
  },
];

/**
 * Pagine fisse dei siti con tema "consigliere". Il tema legge da ciascuna il
 * titolo e i blocchi Hero (apertura in cima), Testo e Immagine.
 */
export const PAGINE_CONSIGLIERE: SitePage[] = [
  {
    slug: "homepage",
    title: "Apertura",
    description: "Un blocco Hero: titolo = frase d'apertura, sottotitolo = introduzione, immagine = ritratto",
    route: "/",
    icon: "🏠",
  },
  {
    slug: "chi-sono",
    title: "Chi sono",
    description: "Titolo e biografia: un blocco Testo, un capoverso per paragrafo",
    route: "/#bio",
    icon: "👤",
  },
  {
    slug: "impegni",
    title: "Perché mi impegno",
    description: "Un blocco Testo: per ogni riquadro una riga di titolo e, a capo, il testo; riga vuota tra un riquadro e l'altro",
    route: "/#ragioni",
    icon: "✅",
  },
  {
    slug: "contatti",
    title: "Contatti",
    description: "Recapiti e indicazioni per scrivere",
    route: "/contatti",
    icon: "📧",
  },
  {
    slug: "amici",
    title: "Amici",
    description: "Un blocco Immagine per ogni amico: logo, nome nel testo alternativo, indirizzo del sito nella didascalia",
    route: "/#amici",
    icon: "🤝",
  },
  {
    slug: "privacy",
    title: "Privacy",
    description: "Informativa sulla privacy del sito",
    route: "/privacy",
    icon: "🔒",
  },
  {
    slug: "cookie-policy",
    title: "Cookie",
    description: "Informativa sull'uso dei cookie",
    route: "/cookie",
    icon: "🍪",
  },
];

/** Pagine fisse del sito su cui lavora l'area admin. */
export function pagineDelSito(storico: boolean): SitePage[] {
  return storico ? SITE_PAGES : PAGINE_CONSIGLIERE;
}

/** Verifica se uno slug corrisponde a una pagina del sito */
export function isSitePage(slug: string): boolean {
  return SITE_PAGES.some((p) => p.slug === slug);
}

/** Trova una pagina del sito dato lo slug */
export function findSitePage(slug: string): SitePage | undefined {
  return SITE_PAGES.find((p) => p.slug === slug);
}

/**
 * Slug riservati — corrispondono a route Next.js fisse o a SITE_PAGES.
 * Non possono essere usati come slug per nuove pagine custom.
 */
export const RESERVED_SLUGS: string[] = [
  ...SITE_PAGES.map((p) => p.slug),
  "admin",
  "api",
  "eventi",
  "approfondimenti",
];

