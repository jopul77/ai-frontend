import type { ReactNode } from "react";
import type { SiteProfile } from "@/lib/site";
import { isModuleEnabled } from "@/lib/site";
import { firma, testo } from "./fonts";
import "./theme.css";

interface Voce {
  href: string;
  etichetta: string;
}

/** Voci del menu: dipendono dai moduli attivi nel profilo. */
export function vociMenu(site: SiteProfile): Voce[] {
  const voci: Voce[] = [{ href: "/", etichetta: "Home" }];
  if (isModuleEnabled(site, "pages")) voci.push({ href: "/chi-sono", etichetta: "Chi sono" });
  if (isModuleEnabled(site, "eventi")) voci.push({ href: "/eventi", etichetta: "Attività in Comune" });
  if (isModuleEnabled(site, "pressSearch") || isModuleEnabled(site, "approfondimenti")) {
    voci.push({ href: "/approfondimenti", etichetta: "News" });
  }
  voci.push({ href: "/contatti", etichetta: "Contatti" });
  return voci;
}

/** Cornice del tema: intestazione con striscia tricolore, corpo, piè di pagina. */
export function ConsigliereShell({
  site,
  children,
}: Readonly<{ site: SiteProfile; children: ReactNode }>) {
  const voci = vociMenu(site);
  const nome = site.name || "Il tuo nome";

  return (
    <div className={`tema-consigliere ${testo.variable} ${firma.variable}`}>
      <header className="tc-header">
        <div className="tc-header-riga">
          <a href="/" className="tc-firma">{nome}</a>
          <nav className="tc-nav" aria-label="Menu principale">
            {voci.map((v) => (
              <a key={v.href} href={v.href}>{v.etichetta}</a>
            ))}
          </nav>
          <details className="tc-menu">
            <summary aria-label="Apri il menu">Menu</summary>
            <nav aria-label="Menu principale">
              {voci.map((v) => (
                <a key={v.href} href={v.href}>{v.etichetta}</a>
              ))}
            </nav>
          </details>
        </div>
        <div className="tc-tricolore" aria-hidden="true" />
      </header>

      <main className="tc-main">{children}</main>

      <footer className="tc-footer">
        <div className="tc-footer-riga">
          <span>
            &copy; {new Date().getFullYear()} {nome}
            {site.description ? ` · ${site.description}` : ""}
          </span>
          <span>
            <a href="/privacy">Privacy</a>
            {" · "}
            <a href="/cookie">Cookie</a>
          </span>
        </div>
      </footer>
    </div>
  );
}
