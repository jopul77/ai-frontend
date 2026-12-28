import { PaginaTema } from "@/themes/consigliere/PagineCms";

/** Pagina fissa non ancora scritta nel CMS (solo siti diversi da quello storico). */
export function PaginaInPreparazione({
  titolo,
  testo,
}: Readonly<{ titolo: string; testo: string }>) {
  return <PaginaTema titolo={titolo} avviso={testo} />;
}
