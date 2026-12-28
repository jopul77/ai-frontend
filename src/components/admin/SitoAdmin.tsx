"use client";

import { createContext, useContext } from "react";

/**
 * Su quale sito sta lavorando l'area admin. Lo decide il server dal profilo
 * del sito (AdminLayout) e non una variabile fissata al momento della build.
 */
export interface SitoAdmin {
  /** Vero per il sito storico: valgono le sue pagine e i suoi blocchi predefiniti. */
  storico: boolean;
  /** Nome del sito, per le etichette che lo citano ("Il commento di ..."). */
  nome?: string;
}

const Contesto = createContext<SitoAdmin>({ storico: true });

export const SitoAdminProvider = Contesto.Provider;

export function useSitoAdmin(): SitoAdmin {
  return useContext(Contesto);
}
