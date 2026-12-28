/**
 * Tipo di un'attività sul sito del consigliere ("In Consiglio", "Sul territorio" o uno
 * scelto dalla redazione).
 *
 * Il tipo scelto a mano è conservato nel campo `organizzatori`, che su questo sito non ha
 * altro uso. Se è vuoto, il tipo si ricava dal luogo: le attività nate da una seduta hanno
 * luogo "Consiglio comunale".
 */
export const TIPI_BASE = ["Sul territorio", "In Consiglio"] as const;

export const LUOGO_CONSIGLIO = "Consiglio comunale";

export function tipoAttivita(a: { organizzatori?: string | null; luogo?: string | null }): string {
  const scelto = (a.organizzatori ?? "").trim();
  if (scelto) return scelto;
  return (a.luogo ?? "").toLowerCase().includes("consiglio") ? "In Consiglio" : "Sul territorio";
}

/** I tipi di base seguiti da quelli già usati nelle attività date, senza ripetizioni. */
export function tipiUsati(attivita: Array<{ organizzatori?: string | null; luogo?: string | null }>): string[] {
  const out: string[] = [...TIPI_BASE];
  for (const a of attivita) {
    const t = tipoAttivita(a);
    if (!out.some((x) => x.toLowerCase() === t.toLowerCase())) out.push(t);
  }
  return out;
}
