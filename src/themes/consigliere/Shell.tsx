import type { ReactNode } from "react";
import type { SiteProfile } from "@/lib/site";
import { isModuleEnabled } from "@/lib/site";
import { firma, testo } from "./fonts";
import { Testata } from "./Testata";
import type { VoceMenu } from "./Testata";
import { Effetti } from "./Effetti";
import "./theme.css";

/** Voci del menu: dipendono dai moduli attivi nel profilo. */
export function vociMenu(site: SiteProfile): VoceMenu[] {
  const voci: VoceMenu[] = [{ href: "/", etichetta: "Home" }];
  if (isModuleEnabled(site, "pages")) voci.push({ href: "/#bio", etichetta: "Chi sono" });
  if (isModuleEnabled(site, "eventi")) voci.push({ href: "/#attivita", etichetta: "Attività in Comune" });
  if (isModuleEnabled(site, "pressSearch") || isModuleEnabled(site, "approfondimenti")) {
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

/** Cornice del tema: intestazione, striscia tricolore, corpo, piè di pagina. */
export function ConsigliereShell({
  site,
  children,
}: Readonly<{ site: SiteProfile; children: ReactNode }>) {
  const nome = site.name || "Il tuo nome";
  const { motto, ruolo } = mottoERuolo(site);

  return (
    <div className={`tema-consigliere ${testo.variable} ${firma.variable}`}>
      <Effetti />
      <div id="page">
        <Testata nome={nome} voci={vociMenu(site)} />
        <div className="trico" aria-hidden="true"><i /><i /><i /></div>
        <main>{children}</main>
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
      </div>
      {/* Il pannello a schede viene montato qui, fuori dalla pagina che rimpicciolisce. */}
      <div id="tc-stage" />
    </div>
  );
}
