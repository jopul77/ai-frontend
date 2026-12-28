"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";

export interface SchedaPannello {
  /** Identificativo usato nell'indirizzo: /#<id> apre il pannello su questa scheda. */
  id: string;
  etichetta: string;
  /** Classi aggiuntive della sezione (per esempio "cobalt box"). */
  classe?: string;
  contenuto: ReactNode;
}

/**
 * Pannello a schede che sale dal basso mentre la pagina dietro rimpicciolisce.
 *
 * Lo stato sta nell'indirizzo (#attivita, #news, #contatto): le voci del menu
 * sono semplici link, il pannello si apre anche arrivando da un'altra pagina e
 * l'indirizzo di una scheda si può condividere.
 */
export function Pannello({ schede }: Readonly<{ schede: SchedaPannello[] }>) {
  const [attiva, setAttiva] = useState<string | null>(null);
  const [destinazione, setDestinazione] = useState<HTMLElement | null>(null);
  const riquadro = useRef<HTMLDivElement>(null);
  const corpo = useRef<HTMLDivElement>(null);

  const ids = schede.map((s) => s.id).join(",");

  useEffect(() => {
    setDestinazione(document.getElementById("tc-stage"));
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

  // Apertura: la pagina resta ferma dov'è, rimpicciolita; un clic su di essa chiude.
  useEffect(() => {
    if (!aperto) return;
    const pagina = document.getElementById("page");
    const y = window.scrollY;
    const precedente = document.activeElement as HTMLElement | null;
    if (pagina) {
      pagina.style.setProperty("--y", `${y}px`);
      pagina.classList.add("shrunk");
      pagina.addEventListener("click", chiudi);
    }
    document.documentElement.classList.add("tc-lock");
    const fuoco = window.setTimeout(
      () => riquadro.current?.querySelector<HTMLElement>(".st-close")?.focus({ preventScroll: true }),
      50,
    );
    const suTasto = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        chiudi();
        return;
      }
      // Tab non esce dal pannello: dall'ultimo elemento torna al primo e viceversa.
      if (e.key !== "Tab" || !riquadro.current) return;
      const fuochi = Array.from(
        riquadro.current.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (fuochi.length === 0) return;
      const primo = fuochi[0], ultimo = fuochi[fuochi.length - 1];
      const attuale = document.activeElement as HTMLElement | null;
      if (!riquadro.current.contains(attuale)) {
        e.preventDefault();
        primo.focus();
      } else if (e.shiftKey && attuale === primo) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && attuale === ultimo) {
        e.preventDefault();
        primo.focus();
      }
    };
    window.addEventListener("keydown", suTasto);
    return () => {
      window.clearTimeout(fuoco);
      window.removeEventListener("keydown", suTasto);
      document.documentElement.classList.remove("tc-lock");
      if (pagina) {
        pagina.removeEventListener("click", chiudi);
        pagina.classList.remove("shrunk");
        pagina.style.removeProperty("--y");
      }
      window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior });
      precedente?.focus?.({ preventScroll: true });
    };
  }, [aperto, chiudi]);

  // Ogni cambio di scheda riparte dall'inizio del contenuto.
  useEffect(() => {
    corpo.current?.scrollTo({ top: 0 });
  }, [attiva]);

  if (!destinazione) return null;

  return createPortal(
    <div
      ref={riquadro}
      className={aperto ? "stage open" : "stage"}
      role="dialog"
      aria-modal="true"
      aria-label="Attività, news e contatti"
      aria-hidden={!aperto}
      inert={!aperto}
      tabIndex={-1}
    >
      <div className="st-head">
        <div className="st-tabs" role="tablist">
          {schede.map((s) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              id={`tc-scheda-${s.id}`}
              aria-selected={attiva === s.id}
              aria-controls={`tc-vista-${s.id}`}
              className={attiva === s.id ? "on" : undefined}
              tabIndex={attiva === s.id ? 0 : -1}
              onKeyDown={(e) => {
                // Frecce per passare da una scheda all'altra, come nelle schede di sistema.
                if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                e.preventDefault();
                const i = schede.findIndex((x) => x.id === s.id);
                const prossima = schede[(i + (e.key === "ArrowRight" ? 1 : schede.length - 1)) % schede.length];
                seleziona(prossima.id);
                document.getElementById(`tc-scheda-${prossima.id}`)?.focus();
              }}
              onClick={() => seleziona(s.id)}
            >
              {s.etichetta}
            </button>
          ))}
        </div>
        <button type="button" className="st-close" onClick={chiudi}>Chiudi</button>
      </div>
      <div className="st-body" ref={corpo}>
        {schede.map((s) => (
          <section
            key={s.id}
            id={`tc-vista-${s.id}`}
            role="tabpanel"
            aria-labelledby={`tc-scheda-${s.id}`}
            className={s.classe ? `view ${s.classe}` : "view"}
            tabIndex={0}
            hidden={attiva !== s.id}
          >
            {s.contenuto}
          </section>
        ))}
      </div>
    </div>,
    destinazione,
  );
}
