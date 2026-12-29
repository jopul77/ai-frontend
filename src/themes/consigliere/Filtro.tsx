"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

/**
 * Ricerca e filtro per tipo sopra un elenco già scritto nella pagina.
 *
 * Le voci sono elementi con l'attributo data-voce; ciascuna porta in data-tipi i propri tipi
 * (separati da "|") e in data-testo il testo in cui cercare. Il componente le mostra o le
 * nasconde: senza JavaScript l'elenco resta tutto visibile e leggibile.
 */
export function Filtro({
  nome,
  tipi,
  iniziali,
  children,
}: Readonly<{
  /** Come chiamare le voci nei messaggi, al plurale: "attività", "notizie". */
  nome: string;
  /** Tipi fra cui scegliere; con meno di due il filtro per tipo non compare. */
  tipi: string[];
  /** Quante voci mostrare finché non si cerca, non si filtra e non si chiede di vederle tutte. */
  iniziali: number;
  children: ReactNode;
}>) {
  const [cerca, setCerca] = useState("");
  const [tipo, setTipo] = useState("");
  const [anno, setAnno] = useState("");
  /** Anni presenti nell'elenco, dal più recente: letti dalle voci, compaiono solo se sono più di uno. */
  const [anni, setAnni] = useState<string[]>([]);
  const [tutte, setTutte] = useState(false);
  const [conteggio, setConteggio] = useState<{ trovate: number; totali: number } | null>(null);
  const elenco = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    const voci = Array.from(elenco.current?.querySelectorAll<HTMLElement>("[data-voce]") ?? []);
    const parole = semplice(cerca).split(" ").filter(Boolean);
    const filtrando = parole.length > 0 || tipo !== "" || anno !== "";
    const presenti = Array.from(new Set(voci.map((v) => v.dataset.anno ?? "").filter(Boolean))).sort().reverse();
    setAnni((prima) => (prima.join() === presenti.join() ? prima : presenti));
    let trovate = 0;
    for (const v of voci) {
      const suoi = (v.dataset.tipi ?? "").split("|");
      const testo = v.dataset.testo ?? "";
      const corrisponde = (tipo === "" || suoi.includes(tipo)) && (anno === "" || v.dataset.anno === anno)
        && parole.every((p) => testo.includes(p));
      if (corrisponde) trovate++;
      // Senza ricerca né filtro si vedono solo le prime, per non allungare la pagina.
      v.hidden = !corrisponde || (!filtrando && !tutte && trovate > iniziali);
    }
    setConteggio({ trovate, totali: voci.length });
  }, [cerca, tipo, anno, tutte, iniziali]);

  const filtrando = cerca.trim() !== "" || tipo !== "" || anno !== "";
  const nascoste = conteggio && !filtrando && !tutte ? Math.max(0, conteggio.totali - iniziali) : 0;

  return (
    <div className="filtro">
      <div className="comandi" role="search" aria-label={`Cerca fra le ${nome}`}>
        <label className="solo-lettori" htmlFor={`${id}-cerca`}>Cerca fra le {nome}</label>
        <input
          id={`${id}-cerca`}
          type="search"
          value={cerca}
          onChange={(e) => setCerca(e.target.value)}
          placeholder={`Cerca fra le ${nome}`}
          autoComplete="off"
          enterKeyHint="search"
        />
        {tipi.length > 1 && (
          // Stessi filtri del prototipo: classe "filters", voce attiva con "on".
          <div className="filters" role="group" aria-label="Mostra solo un tipo">
            {["", ...tipi].map((t) => (
              <button key={t || "tutte"} type="button" aria-pressed={tipo === t}
                className={tipo === t ? "on" : undefined} onClick={() => setTipo(t)}>
                {t || "Tutte"}
              </button>
            ))}
          </div>
        )}
        {anni.length > 1 && (
          <div className="filters anni" role="group" aria-label="Mostra solo un anno">
            {["", ...anni].map((a) => (
              <button key={a || "sempre"} type="button" aria-pressed={anno === a}
                className={anno === a ? "on" : undefined} onClick={() => setAnno(a)}>
                {a || "Tutti gli anni"}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Annuncio per chi usa un lettore di schermo: quante voci restano dopo il filtro. */}
      <p className="esito" role="status" aria-live="polite">
        {conteggio && filtrando
          ? conteggio.trovate === 0
            ? `Nessun risultato fra le ${nome}.`
            : `${conteggio.trovate} di ${conteggio.totali} ${nome}.`
          : conteggio && conteggio.totali > iniziali
            ? `${conteggio.totali} ${nome} in tutto.`
            : ""}
      </p>

      <div ref={elenco}>{children}</div>

      {conteggio && filtrando && conteggio.trovate === 0 && (
        <p className="more">
          Nessun risultato.{" "}
          <button type="button" onClick={() => { setCerca(""); setTipo(""); setAnno(""); }}>Togli ricerca e filtri</button>
        </p>
      )}
      {nascoste > 0 && (
        <p className="more">
          <button type="button" onClick={() => setTutte(true)}>Tutte le {nome} (altre {nascoste})</button>
        </p>
      )}
    </div>
  );
}

/** Minuscole e senza accenti, così "citta" trova "città". */
export function semplice(testo: string): string {
  return testo.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}
