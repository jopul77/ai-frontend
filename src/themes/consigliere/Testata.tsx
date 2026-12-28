"use client";

import { useEffect, useState } from "react";

export interface VoceMenu {
  href: string;
  etichetta: string;
}

/** Intestazione del tema: nome, menu e pulsante "Menu" sugli schermi stretti. */
export function Testata({ nome, voci }: Readonly<{ nome: string; voci: VoceMenu[] }>) {
  const [aperto, setAperto] = useState(false);
  // Esc chiude il menu aperto sugli schermi stretti e riporta il fuoco sul pulsante.
  useEffect(() => {
    if (!aperto) return;
    const suTasto = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAperto(false);
      document.querySelector<HTMLElement>(".tema-consigliere .burger")?.focus();
    };
    window.addEventListener("keydown", suTasto);
    return () => window.removeEventListener("keydown", suTasto);
  }, [aperto]);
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
