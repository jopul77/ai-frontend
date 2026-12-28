"use client";

import { useSitoAdmin } from "./SitoAdmin";

/** Titolo di una pagina dell'area admin, con le parole del sito su cui si lavora. */
export function TitoloSito({ storico, altrove }: Readonly<{ storico: string; altrove: string }>) {
  const sito = useSitoAdmin();
  return <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">{sito.storico ? storico : altrove}</h2>;
}
