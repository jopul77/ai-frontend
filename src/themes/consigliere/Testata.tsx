"use client";

import { useState } from "react";

export interface VoceMenu {
  href: string;
  etichetta: string;
}

/** Intestazione del tema: nome, menu e pulsante "Menu" sugli schermi stretti. */
export function Testata({ nome, voci }: Readonly<{ nome: string; voci: VoceMenu[] }>) {
  const [aperto, setAperto] = useState(false);
  return (
    <header className="nav" id="top">
      <a className="brand" href="/">{nome}</a>
      <button
        className="burger"
        type="button"
        aria-label={aperto ? "Chiudi il menu" : "Apri il menu"}
        aria-expanded={aperto}
        aria-controls="menu"
        onClick={() => setAperto((v) => !v)}
      >
        Menu
      </button>
      <nav id="menu" className={aperto ? "open" : undefined} aria-label="Menu principale">
        {voci.map((v) => (
          <a key={v.href} href={v.href} onClick={() => setAperto(false)}>{v.etichetta}</a>
        ))}
      </nav>
    </header>
  );
}
