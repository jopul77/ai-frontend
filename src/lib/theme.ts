import type { SiteProfile } from "@/lib/site";

/**
 * Tema grafico del sito. Il tema segue il profilo attivo nel backend: stesso
 * codice per tutti i siti, aspetto diverso. "default" è l'aspetto storico.
 */
export type SiteTheme = "default" | "consigliere";

export function themeOf(site: SiteProfile): SiteTheme {
  return site.id === "consigliere" ? "consigliere" : "default";
}
