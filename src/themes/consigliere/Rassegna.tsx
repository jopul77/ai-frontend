import type { ApprofondimentoDto } from "@/lib/api";
import { giorno, linkFacebook, linkWhatsApp } from "./Carte";
import { radiceApi } from "./Consiglio";

/**
 * Rassegna stampa: notizie delle testate scelte dalla redazione e pubblicate
 * con un commento. Della fonte si mostrano titolo, testata, data e il link
 * all'articolo; il testo resta sul sito della testata.
 */

export interface VoceRassegna {
  id: string;
  fonte: string;
  titolo: string;
  url: string;
  sommario: string | null;
  /** Istante ISO, oppure secondi dall'epoca. */
  pubblicata: string | number | null;
  commento: string | null;
}

export function dataRassegna(v: VoceRassegna["pubblicata"]): string {
  if (v === null || v === undefined) return "";
  const d = typeof v === "number" ? new Date(v * 1000) : new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

/** Voci pubblicate e visibili a tutti, dalla più recente. */
export async function rassegnaPubblicata(quante: number): Promise<VoceRassegna[]> {
  const radice = radiceApi();
  if (!radice) return [];
  try {
    const res = await fetch(`${radice}/rassegna?size=${quante}`, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const dati = (await res.json()) as { content?: VoceRassegna[] };
    return dati.content ?? [];
  } catch {
    return [];
  }
}

export function CartaRassegna({ voce, nomeProprio }: Readonly<{ voce: VoceRassegna; nomeProprio: string }>) {
  const data = dataRassegna(voce.pubblicata);
  return (
    <article className="pcard">
      <div className="pa">
        <span className="tag">{[voce.fonte, data ? giorno(data) : ""].filter(Boolean).join(" · ")}</span>
        <h3>{voce.titolo}</h3>
        <a className="read" href={voce.url} target="_blank" rel="noopener noreferrer">
          Leggi l&apos;articolo <span aria-hidden="true">↗</span>
        </a>
      </div>
      <div className="pc">
        {voce.commento && (
          <>
            <span className="lab">Il commento di {nomeProprio}</span>
            <p>{voce.commento}</p>
          </>
        )}
        <a
          className="wa"
          href={linkWhatsApp(voce.titolo, voce.url, voce.commento ?? undefined, nomeProprio)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Condividi su WhatsApp
        </a>
        <a className="wa" href={linkFacebook(voce.url)} target="_blank" rel="noopener noreferrer">
          Condividi su Facebook
        </a>
      </div>
    </article>
  );
}

/** Una voce dell'elenco News: articolo del CMS oppure voce della rassegna. */
export type VoceNews =
  | { tipo: "articolo"; data: string; news: ApprofondimentoDto }
  | { tipo: "rassegna"; data: string; voce: VoceRassegna };

/** Articoli e rassegna in un elenco solo, dal più recente. */
export function unisciNews(articoli: ApprofondimentoDto[], rassegna: VoceRassegna[]): VoceNews[] {
  const voci: VoceNews[] = [
    ...articoli.map((news) => ({ tipo: "articolo" as const, data: String(news.data ?? ""), news })),
    ...rassegna.map((voce) => ({ tipo: "rassegna" as const, data: dataRassegna(voce.pubblicata), voce })),
  ];
  return voci.sort((a, b) => b.data.localeCompare(a.data));
}
