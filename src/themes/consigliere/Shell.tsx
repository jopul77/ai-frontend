import type { ReactNode } from "react";
import type { SiteProfile } from "@/lib/site";
import { isModuleEnabled } from "@/lib/site";
import { api } from "@/lib/api";
import { firma, testo } from "./fonts";
import { Testata } from "./Testata";
import type { VoceMenu } from "./Testata";
import { Cornice } from "./Cornice";
import "./theme.css";

/** La presentazione esiste solo se nel CMS c'è la pagina "chi-sono". */
async function haChiSono(): Promise<boolean> {
  try {
    return Boolean(await api.pages.bySlug("chi-sono"));
  } catch {
    return false;
  }
}

/**
 * Voci del menu: dipendono dai moduli attivi nel profilo. "Chi sono" compare
 * solo quando la sezione esiste, per non avere una voce che non porta a nulla.
 */
/** La voce News compare solo quando c'è almeno una notizia pubblicata. */
async function haNews(): Promise<boolean> {
  try {
    const r = await api.approfondimenti.list({ page: 0, size: 1 });
    return (r?.items?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

export function vociMenu(site: SiteProfile, conChiSono: boolean, conNews = true): VoceMenu[] {
  const voci: VoceMenu[] = [{ href: "/", etichetta: "Home" }];
  if (conChiSono && isModuleEnabled(site, "pages")) voci.push({ href: "/#bio", etichetta: "Chi sono" });
  if (isModuleEnabled(site, "eventi")) voci.push({ href: "/#attivita", etichetta: "Attività in Comune" });
  if (conNews && (isModuleEnabled(site, "pressSearch") || isModuleEnabled(site, "approfondimenti"))) {
    voci.push({ href: "/#news", etichetta: "News" });
  }
  voci.push({ href: "/#contatti", etichetta: "Contatti" });
  return voci;
}

/**
 * La descrizione del profilo può avere la forma "motto, ruolo": il ruolo va
 * sotto il nome e nel piè di pagina a sinistra, il motto a destra.
 */
export function mottoERuolo(site: SiteProfile): { motto: string; ruolo: string } {
  const d = (site.description || "").trim();
  const i = d.indexOf(",");
  if (i < 0) return { motto: "", ruolo: d };
  const ruolo = d.slice(i + 1).trim();
  return { motto: d.slice(0, i).trim(), ruolo: ruolo.charAt(0).toUpperCase() + ruolo.slice(1) };
}

/**
 * Cornice del tema: intestazione, striscia tricolore, corpo, piè di pagina.
 * L'area admin e l'accesso restano fuori dalla cornice (vedi Cornice).
 */
export async function ConsigliereShell({
  site,
  children,
}: Readonly<{ site: SiteProfile; children: ReactNode }>) {
  const nome = site.name || "Il tuo nome";
  const { motto, ruolo } = mottoERuolo(site);
  const [conChiSono, conNews] = await Promise.all([haChiSono(), haNews()]);

  return (
    <Cornice
      classe={`tema-consigliere ${testo.variable} ${firma.variable}`}
      testata={
        <>
          <Testata nome={nome} voci={vociMenu(site, conChiSono, conNews)} />
          <div className="trico" aria-hidden="true"><i /><i /><i /></div>
        </>
      }
      pie={
        <footer>
          <span>
            &copy; {nome}
            {ruolo ? ` · ${ruolo}` : ""}
          </span>
          <span>
            {motto ? `${motto} · ` : ""}
            <a href="/privacy">Privacy</a> · <a href="/cookie">Cookie</a>
          </span>
        </footer>
      }
    >
      {children}
    </Cornice>
  );
}
