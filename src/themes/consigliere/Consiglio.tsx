import { api } from "@/lib/api";
import type { EventoDto } from "@/lib/api";
import { CartaAttivita, RigaAttivita, riassunto } from "./Carte";

/**
 * Interventi in Consiglio comunale: i frammenti di seduta pubblicati dal
 * backend. Compaiono tra le attività insieme a quelle scritte a mano.
 */

export interface Frammento {
  id: string;
  sedutaId: string;
  /** Giorno della seduta: "AAAA-MM-GG", oppure [anno, mese, giorno]. */
  sedutaData: string | number[] | null;
  startSec: number;
  endSec: number;
  puntoOdg: string | null;
  testo: string | null;
  linkUrl: string | null;
  eventoId: string | null;
  /** Titolo, descrizione e citazione letterale proposti dall'IA e rivisti dalla redazione. */
  sintesi?: { titolo: string; descrizione: string; citazione: string | null } | null;
}

/** Più frammenti dello stesso punto, nella stessa seduta, sono una voce sola. */
export interface InterventoConsiglio {
  chiave: string;
  data: string;
  titolo: string;
  estratto: string;
  /** Passo letterale della trascrizione, se disponibile. */
  citazione: string | null;
  frammenti: Frammento[];
}

export type VoceAttivita =
  | { tipo: "attivita"; data: string; attivita: EventoDto }
  | { tipo: "consiglio"; data: string; intervento: InterventoConsiglio };

export function radiceApi(): string | null {
  const base = (process.env.API_URL_SERVER || process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
  if (!base) return null;
  return /\/api$/.test(base) ? base : `${base}/api`;
}

/** Frammenti pubblicati; con `eventoId` solo quelli collegati a quell'attività. */
export async function frammentiPubblicati(eventoId?: string | number): Promise<Frammento[]> {
  const radice = radiceApi();
  if (!radice) return [];
  const filtro = eventoId === undefined ? "" : `&eventoId=${encodeURIComponent(String(eventoId))}`;
  try {
    const res = await fetch(`${radice}/frammenti-seduta?size=500${filtro}`, { next: { revalidate: 300 } });
    if (!res.ok) return [];
    const dati = (await res.json()) as { content?: Frammento[] };
    return dati.content ?? [];
  } catch {
    return [];
  }
}

export function dataSeduta(valore: Frammento["sedutaData"]): string {
  if (!valore) return "";
  if (typeof valore === "string") return valore;
  const [a, m, g] = valore;
  return `${a}-${String(m).padStart(2, "0")}-${String(g).padStart(2, "0")}`;
}

export function durata(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m} min ${String(s).padStart(2, "0")} s` : `${s} s`;
}

const TIPI_ATTO = ["interrogazione", "interpellanza", "mozione", "ordine del giorno", "question time", "delibera"];
/** Formule dopo le quali la fonte scrive l'argomento dell'atto. */
const PRIMA_DELL_ARGOMENTO =
  /\b(?:in ordine a(?:lla|llo|ll'|i|gli|lle|l)?|in merito a(?:lla|llo|ll'|i|gli|lle|l)?|avente ad oggetto|ad oggetto|relativ[ao] a(?:lla|llo|ll'|i|gli|lle|l)?|riguardante|concernente)\s*:?\s*/i;

function iniziale(testo: string): string {
  return testo.charAt(0).toUpperCase() + testo.slice(1);
}

/**
 * Titolo nella forma del prototipo, "Tipo: argomento", ricavato dal punto
 * all'ordine del giorno. La fonte lo scrive in maiuscolo e con la numerazione
 * davanti ("PUNTO AL N° 1 DELL'O.d.G.: INTERPELLANZA ... IN ORDINE A ...").
 */
/** Nomi che dopo il passaggio al minuscolo devono riavere la maiuscola. */
const NOMI_NOTI: Array<[RegExp, string]> = [
  [/\bfratelli d[’']italia\b/g, "Fratelli d’Italia"],
  [/\bpartito democratico\b/g, "Partito Democratico"],
  [/\breggio emilia\b/g, "Reggio Emilia"],
  [/\bitalia\b/g, "Italia"],
  [/\bemilia[- ]romagna\b/g, "Emilia-Romagna"],
];

/**
 * I punti all'ordine del giorno arrivano tutti in maiuscolo: riportati a frase, i nomi propri
 * perdono l'iniziale. Qui la riprendono quelli noti e tutto ciò che sta fra virgolette, che
 * negli atti è sempre un nome (“Antonio Panizzi”, “Rita Levi Montalcini”).
 */
export function nomiPropri(testo: string): string {
  let t = testo.replace(/([“"«])([^”"»]{2,60})([”"»])/g, (_m, a: string, dentro: string, c: string) =>
    a + dentro.replace(/(^|[\s'’-])(\p{L})(?=\p{L}{2})/gu, (_x, s: string, l: string) => s + l.toUpperCase()) + c);
  for (const [re, con] of NOMI_NOTI) t = t.replace(re, con);
  return t;
}

export function titoloDaPunto(punto: string | null): string {
  if (!punto) return "Intervento in Consiglio comunale";
  let testo = punto
    .replace(/^\s*PUNTO\s+AL\s+N\S*\s*\d+\s+DELL\S*O\.?\s*d\.?\s*G\.?\s*:?\s*/i, "")
    .replace(/^\s*[A-ZÀ-Ú ]+?\s+N\.?\s*\d+\s*:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!testo) return "Intervento in Consiglio comunale";
  if (testo === testo.toUpperCase()) testo = nomiPropri(testo.toLowerCase());
  const tipo = TIPI_ATTO.find((t) => testo.toLowerCase().startsWith(t));
  const taglio = testo.match(PRIMA_DELL_ARGOMENTO);
  if (tipo && taglio && taglio.index !== undefined) {
    const argomento = testo.slice(taglio.index + taglio[0].length).trim();
    if (argomento) return riassunto(`${iniziale(tipo)}: ${argomento}`, 150);
  }
  return riassunto(iniziale(testo), 150);
}

export function raggruppa(frammenti: Frammento[]): InterventoConsiglio[] {
  const gruppi = new Map<string, InterventoConsiglio>();
  const ordinati = [...frammenti].sort((a, b) => a.startSec - b.startSec);
  for (const f of ordinati) {
    const chiave = `${f.sedutaId}|${f.puntoOdg ?? ""}`;
    const gruppo = gruppi.get(chiave);
    if (gruppo) {
      gruppo.frammenti.push(f);
    } else {
      gruppi.set(chiave, {
        chiave,
        data: dataSeduta(f.sedutaData),
        titolo: titoloDaPunto(f.puntoOdg),
        // La trascrizione automatica non si pubblica: il testo arriva solo dalla sintesi rivista.
        estratto: "",
        citazione: null,
        frammenti: [f],
      });
    }
  }
  // Con la sintesi, titolo e descrizione vengono dall'intervento più lungo che ne ha una.
  for (const g of gruppi.values()) {
    const conSintesi = g.frammenti
      .filter((f) => f.sintesi?.titolo)
      .sort((a, b) => b.endSec - b.startSec - (a.endSec - a.startSec))[0];
    if (conSintesi?.sintesi) {
      g.titolo = conSintesi.sintesi.titolo;
      g.estratto = conSintesi.sintesi.descrizione;
      g.citazione = conSintesi.sintesi.citazione;
    }
  }
  return [...gruppi.values()];
}

/** Attività scritte a mano e interventi in Consiglio, dal più recente. */
export async function vociAttivita(): Promise<VoceAttivita[]> {
  const [attivita, frammenti] = await Promise.all([
    api.eventi
      .list({ size: 100, filter: "all" })
      .then((r) => r.items ?? [])
      .catch(() => [] as EventoDto[]),
    frammentiPubblicati(),
  ]);
  const voci: VoceAttivita[] = [
    ...attivita.map((a): VoceAttivita => ({ tipo: "attivita", data: a.data ?? "", attivita: a })),
    // i frammenti collegati a un'attività si leggono nella pagina di quell'attività
    ...raggruppa(frammenti.filter((f) => !f.eventoId)).map(
      (i): VoceAttivita => ({ tipo: "consiglio", data: i.data, intervento: i }),
    ),
  ];
  return voci.sort((a, b) => b.data.localeCompare(a.data));
}

/* ── Schede ────────────────────────────────────────────────── */

export function LinkInterventi({ frammenti }: Readonly<{ frammenti: Frammento[] }>) {
  const conLink = frammenti.filter((f) => f.linkUrl);
  if (conLink.length === 0) return null;
  return (
    <p className="files">
      {conLink.map((f, i) => (
        <a key={f.id} className="link" href={f.linkUrl as string} target="_blank" rel="noopener noreferrer">
          {conLink.length > 1
            ? `Guarda l'intervento ${i + 1}`
            : "Guarda il video"} ({durata(Math.max(0, f.endSec - f.startSec))})
        </a>
      ))}
    </p>
  );
}

export function CartaConsiglio({ intervento }: Readonly<{ intervento: InterventoConsiglio }>) {
  return (
    <RigaAttivita
      data={intervento.data}
      titolo={intervento.titolo}
      testo={intervento.estratto || undefined}
      ambito="In Consiglio"
    >
      {intervento.citazione && <p className="cit">«{intervento.citazione}»</p>}
      <LinkInterventi frammenti={intervento.frammenti} />
    </RigaAttivita>
  );
}

export function ElencoVoci({ voci }: Readonly<{ voci: VoceAttivita[] }>) {
  return (
    <div>
      {voci.map((v) =>
        v.tipo === "attivita" ? (
          <CartaAttivita key={`a-${v.attivita.slug}`} attivita={v.attivita} />
        ) : (
          <CartaConsiglio key={`c-${v.intervento.chiave}`} intervento={v.intervento} />
        ),
      )}
    </div>
  );
}
