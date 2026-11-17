/**
 * Profilo del sito, letto dal backend (GET /api/site).
 *
 * Il profilo vive in un posto solo: la configurazione del backend. Il frontend
 * lo legge lato server e lo usa per nome, descrizione e moduli attivi. Se il
 * backend non risponde si usano i valori di ripiego presi dalle variabili
 * d'ambiente, con tutti i moduli del sito pubblico attivi.
 */

export interface SiteModules {
  posts: boolean;
  pages: boolean;
  approfondimenti: boolean;
  eventi: boolean;
  relatori: boolean;
  podcast: boolean;
  pressSearch: boolean;
  whatsappIngestion: boolean;
  socialPublishing: boolean;
  newsletter: boolean;
  classification: boolean;
  publicSite: boolean;
}

export interface SiteClassification {
  taxonomy: string;
  mode: string;
  multiLabel: boolean;
  maxLabels: number;
  versionedDocuments: boolean;
}

export interface SiteRetrieval {
  citationsRequired: boolean;
  entityLinking: boolean;
  entityTypes: string[];
}

export interface SiteProfile {
  id: string;
  name: string;
  description: string;
  kind: string;
  language: string;
  modules: SiteModules;
  classification: SiteClassification;
  retrieval: SiteRetrieval;
}

export type SiteModule = keyof SiteModules;

/** Valori usati quando il backend non espone ancora il profilo. */
const FALLBACK: SiteProfile = {
  id: process.env.NEXT_PUBLIC_SITE_ID || "default",
  name: process.env.NEXT_PUBLIC_SITE_NAME || "",
  description: process.env.NEXT_PUBLIC_SITE_DESCRIPTION || "",
  kind: "",
  language: "it",
  modules: {
    posts: true,
    pages: true,
    approfondimenti: true,
    eventi: true,
    relatori: true,
    podcast: true,
    pressSearch: true,
    whatsappIngestion: true,
    socialPublishing: true,
    newsletter: false,
    classification: false,
    publicSite: true,
  },
  classification: {
    taxonomy: "categories",
    mode: "examples",
    multiLabel: true,
    maxLabels: 3,
    versionedDocuments: false,
  },
  retrieval: {
    citationsRequired: false,
    entityLinking: false,
    entityTypes: [],
  },
};

/** Secondi di validità della risposta in cache lato server. */
const REVALIDATE_SECONDS = 300;

function siteEndpoint(): string {
  const base = (
    process.env.API_URL_SERVER ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8080"
  ).replace(/\/$/, "");
  return /\/api$/.test(base) ? `${base}/site` : `${base}/api/site`;
}

/**
 * Restituisce il profilo del sito. Da usare nei Server Component, nei route
 * handler e in generateMetadata. Non lancia mai: in caso di errore torna il
 * profilo di ripiego.
 */
export async function getSiteProfile(): Promise<SiteProfile> {
  try {
    const res = await fetch(siteEndpoint(), {
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) return FALLBACK;
    const data = (await res.json()) as Partial<SiteProfile>;
    return {
      ...FALLBACK,
      ...data,
      modules: { ...FALLBACK.modules, ...(data.modules ?? {}) },
      classification: { ...FALLBACK.classification, ...(data.classification ?? {}) },
      retrieval: { ...FALLBACK.retrieval, ...(data.retrieval ?? {}) },
    };
  } catch {
    return FALLBACK;
  }
}

/** Vero se il modulo è attivo nel profilo. */
export function isModuleEnabled(site: SiteProfile, module: SiteModule): boolean {
  return site.modules[module] === true;
}
