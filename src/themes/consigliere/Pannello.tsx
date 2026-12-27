"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

export interface SchedaPannello {
  /** Identificativo usato nell'indirizzo: /#<id> apre il pannello su questa scheda. */
  id: string;
  etichetta: string;
  contenuto: ReactNode;
}

/**
 * Pannello a schede che sale sopra la home lasciando visibile l'intestazione.
 *
 * Lo stato sta nell'indirizzo (#attivita, #news, #contatti): le voci del menu
 * sono semplici link, il pannello si apre anche arrivando da un'altra pagina e
 * l'indirizzo di una scheda si può condividere. Il contenuto delle schede è
 * già nell'HTML della pagina anche a pannello chiuso.
 */
export function Pannello({ schede }: Readonly<{ schede: SchedaPannello[] }>) {
  const [attiva, setAttiva] = useState<string | null>(null);
  const riquadro = useRef<HTMLDivElement>(null);
  const focusPrecedente = useRef<HTMLElement | null>(null);

  const ids = schede.map((s) => s.id).join(",");

  useEffect(() => {
    const valide = ids.split(",");
    const leggi = () => {
      const id = decodeURIComponent(window.location.hash.slice(1));
      setAttiva(valide.includes(id) ? id : null);
    };
    leggi();
    window.addEventListener("hashchange", leggi);
    return () => window.removeEventListener("hashchange", leggi);
  }, [ids]);

  const chiudi = useCallback(() => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setAttiva(null);
  }, []);

  const seleziona = useCallback((id: string) => {
    window.history.replaceState(null, "", `#${id}`);
    setAttiva(id);
  }, []);

  const aperto = attiva !== null;

  // Apertura e chiusura: blocco dello scorrimento della pagina, Esc, focus.
  useEffect(() => {
    if (!aperto) return;
    focusPrecedente.current = document.activeElement as HTMLElement | null;
    const scorrimento = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    riquadro.current?.focus({ preventScroll: true });
    const suTasto = (e: KeyboardEvent) => {
      if (e.key === "Escape") chiudi();
    };
    window.addEventListener("keydown", suTasto);
    return () => {
      document.body.style.overflow = scorrimento;
      window.removeEventListener("keydown", suTasto);
      focusPrecedente.current?.focus?.({ preventScroll: true });
    };
  }, [aperto, chiudi]);

  // Ogni cambio di scheda riparte dall'inizio del contenuto.
  useEffect(() => {
    riquadro.current?.querySelector(".tc-pannello-corpo")?.scrollTo({ top: 0 });
  }, [attiva]);

  return (
    <>
      <div className="tc-velo" data-aperto={aperto} onClick={chiudi} aria-hidden="true" />
      <div
        ref={riquadro}
        className="tc-pannello"
        data-aperto={aperto}
        role="dialog"
        aria-label="Attività, news e contatti"
        tabIndex={-1}
        inert={!aperto}
      >
        <div className="tc-pannello-barra">
          <div className="tc-pannello-schede" role="tablist" aria-label="Sezioni">
            {schede.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                id={`tc-scheda-${s.id}`}
                aria-selected={attiva === s.id}
                aria-controls={`tc-contenuto-${s.id}`}
                className="tc-linguetta"
                onClick={() => seleziona(s.id)}
              >
                {s.etichetta}
              </button>
            ))}
          </div>
          <button type="button" className="tc-chiudi" onClick={chiudi}>
            Chiudi
          </button>
        </div>
        <div className="tc-pannello-corpo">
          {schede.map((s) => (
            <section
              key={s.id}
              id={`tc-contenuto-${s.id}`}
              role="tabpanel"
              aria-labelledby={`tc-scheda-${s.id}`}
              hidden={attiva !== s.id}
              className="tc-pannello-sezione"
            >
              {s.contenuto}
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
