"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Effetti } from "./Effetti";

/** Percorsi che non appartengono al sito pubblico e hanno un aspetto proprio. */
function fuoriDalTema(percorso: string): boolean {
  return percorso === "/admin" || percorso.startsWith("/admin/") || percorso === "/login";
}

/**
 * Applica il tema solo alle pagine pubbliche. Area admin e accesso vengono
 * restituite così come sono: niente intestazione del sito attorno, e nessuna
 * regola del tema (tutte sotto .tema-consigliere) che ne alteri l'aspetto.
 */
export function Cornice({
  classe,
  testata,
  pie,
  children,
}: Readonly<{ classe: string; testata: ReactNode; pie: ReactNode; children: ReactNode }>) {
  const percorso = usePathname() ?? "/";
  if (fuoriDalTema(percorso)) return <>{children}</>;
  return (
    <div className={classe}>
      <Effetti />
      <div id="page">
        <a className="salta" href="#contenuto">Vai al contenuto</a>
        {testata}
        <main id="contenuto" tabIndex={-1}>{children}</main>
        {pie}
      </div>
      {/* Il pannello a schede viene montato qui, fuori dalla pagina che rimpicciolisce. */}
      <div id="tc-stage" />
    </div>
  );
}
