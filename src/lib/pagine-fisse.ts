import type { Metadata } from "next";
import { api } from "@/lib/api";
import { getSiteProfile } from "@/lib/site";
import { themeOf } from "@/lib/theme";
import { getDefaultBlocks } from "@/lib/default-page-blocks";
import { serializeBlocks } from "@/components/admin/builder/types";

/**
 * Pagine fisse del sito (contatti, privacy, ...).
 *
 * I contenuti predefiniti scritti nel codice appartengono al sito storico:
 * valgono solo con il tema "default". Con ogni altro tema una pagina mostra
 * soltanto ciò che è stato scritto nel CMS, mai i dati di un altro sito.
 */

/** Vero se il sito attivo è quello storico, per cui valgono i contenuti nel codice. */
export async function isTemaStorico(): Promise<boolean> {
  return themeOf(await getSiteProfile()) === "default";
}

/**
 * Contenuto di una pagina fissa: quello del CMS se esiste, altrimenti i blocchi
 * predefiniti (solo tema storico), altrimenti null.
 */
export async function contenutoPagina(slug: string): Promise<string | null> {
  try {
    const page = await api.pages.bySlug(slug);
    if (page.content?.trim()) return page.content;
  } catch {
    // pagina non presente nel CMS
  }
  if (!(await isTemaStorico())) return null;
  const blocchi = getDefaultBlocks(slug);
  return blocchi.length > 0 ? serializeBlocks(blocchi) : null;
}

/**
 * Metadati di una pagina fissa: quelli storici per il tema "default"; per gli
 * altri temi solo titolo e indirizzo canonico, senza descrizioni altrui.
 */
export async function metadatiPagina(storici: Metadata, titolo?: string): Promise<Metadata> {
  if (await isTemaStorico()) return storici;
  return { title: titolo ?? storici.title, alternates: storici.alternates };
}
