import { deserializeBlocks, isBlockContent } from "@/components/admin/builder/types";

export interface Amico {
  nome: string;
  logo: string;
  indirizzo: string | null;
}

/** Solo indirizzi web veri: tutto il resto non diventa un collegamento. */
function indirizzoWeb(testo: string): string | null {
  const t = testo.trim();
  if (!t) return null;
  const con = /^https?:\/\//i.test(t) ? t : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(t) ? `https://${t}` : "";
  try {
    return con ? new URL(con).toString() : null;
  } catch {
    return null;
  }
}

/**
 * Gli amici si scrivono nella pagina «amici» dell'area admin: un blocco Immagine per ciascuno,
 * con il logo, il nome nel testo alternativo e l'indirizzo del sito nella didascalia.
 */
export function amiciDi(contenuto: string | null | undefined): Amico[] {
  if (!contenuto || !isBlockContent(contenuto)) return [];
  const out: Amico[] = [];
  for (const b of deserializeBlocks(contenuto)) {
    if (b.type !== "image") continue;
    const p = b.props as { src?: string; alt?: string; caption?: string };
    const logo = String(p.src ?? "").trim();
    if (!logo) continue;
    const indirizzo = indirizzoWeb(String(p.caption ?? ""));
    const nome = String(p.alt ?? "").trim() || (indirizzo ? new URL(indirizzo).hostname.replace(/^www\./, "") : "Amico");
    out.push({ nome, logo, indirizzo });
  }
  return out;
}

/** Fascia con i loghi degli amici; nulla se l'elenco è vuoto. */
export function Amici({ titolo, amici }: Readonly<{ titolo: string; amici: Amico[] }>) {
  if (amici.length === 0) return null;
  return (
    <section className="sec amici" id="amici">
      <div className="wrap">
        <p className="eyebrow">{titolo}</p>
        <ul>
          {amici.map((a) => (
            <li key={a.logo}>
              {a.indirizzo ? (
                <a href={a.indirizzo} target="_blank" rel="noopener noreferrer" title={a.nome}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.logo} alt={a.nome} loading="lazy" />
                  <span>{a.nome}</span>
                </a>
              ) : (
                <div>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={a.logo} alt={a.nome} loading="lazy" />
                  <span>{a.nome}</span>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
