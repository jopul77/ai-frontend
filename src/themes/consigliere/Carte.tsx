import type { ApprofondimentoDto, EventoDto } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media-url";
import { deserializeBlocks, isBlockContent } from "@/components/admin/builder/types";

/* ── Testo ─────────────────────────────────────────────────── */

/**
 * HTML di un contenuto. L'editor dell'area admin salva le pagine a blocchi:
 * in quel caso si prendono, nell'ordine, i soli blocchi di testo.
 */
export function htmlDi(contenuto: string | null | undefined): string {
  if (!contenuto) return "";
  if (!isBlockContent(contenuto)) return contenuto;
  return deserializeBlocks(contenuto)
    .map((b) => (b.type === "text" ? String((b.props as { html?: string }).html ?? "") : ""))
    .filter(Boolean)
    .join("\n\n");
}

/** Testo semplice da un contenuto che può essere HTML o a blocchi. */
export function soloTesto(contenuto: string | null | undefined): string {
  return htmlDi(contenuto)
    .replace(/<\/(p|div|h[1-6]|li)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .trim();
}

export function paragrafi(contenuto: string | null | undefined): string[] {
  return soloTesto(contenuto)
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function giorno(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
}

export function riassunto(testo: string, max = 180): string {
  if (testo.length <= max) return testo;
  const taglio = testo.slice(0, max);
  return `${taglio.slice(0, Math.max(taglio.lastIndexOf(" "), 80))}…`;
}

/** Indirizzo pubblico del sito, senza barra finale ("" se non configurato). */
export function baseSito(): string {
  return (process.env.SITE_URL || process.env.AUTH_URL || "").replace(/\/$/, "");
}

export function linkWhatsApp(titolo: string, indirizzo: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${titolo} ${indirizzo}`)}`;
}

/* ── Schede ────────────────────────────────────────────────── */

/** Link a video e documenti di un'attività; nulla se non ce ne sono. */
export function Allegati({ attivita }: Readonly<{ attivita: EventoDto }>) {
  const documenti = (attivita.documenti ?? [])
    .map((d) => ({ id: d.id, url: resolveMediaUrl(d) }))
    .filter((d): d is { id: number; url: string } => Boolean(d.url));
  if (!attivita.videoUrl && documenti.length === 0) return null;
  return (
    <div className="tc-allegati">
      {attivita.videoUrl && (
        <a href={attivita.videoUrl} target="_blank" rel="noopener noreferrer">Video ↗</a>
      )}
      {documenti.map((d) => (
        <a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer">Documento ↗</a>
      ))}
    </div>
  );
}

/** Atti che si discutono in aula: servono a distinguere "In Consiglio" da "Sul territorio". */
const ATTI_CONSILIARI = /^(interrogazion|interpellanz|mozion|ordine del giorno|question time|emendament|delibera)/i;

export function ambitoDi(titolo: string): string {
  return ATTI_CONSILIARI.test(titolo.trim()) ? "In Consiglio" : "Sul territorio";
}

/**
 * Riga di attività come nel prototipo: data a sinistra, titolo e una riga di
 * testo al centro, ambito a destra.
 */
export function RigaAttivita({
  data,
  titolo,
  href,
  testo,
  ambito,
  children,
}: Readonly<{
  data: string;
  titolo: string;
  href?: string;
  testo?: string;
  ambito: string;
  children?: React.ReactNode;
}>) {
  return (
    <li className="tc-carta tc-riga">
      <span className="tc-riga-data">{giorno(data)}</span>
      <div className="tc-riga-corpo">
        {href ? (
          <a className="tc-carta-titolo" href={href}>{titolo}</a>
        ) : (
          <span className="tc-carta-titolo">{titolo}</span>
        )}
        {testo && <p>{testo}</p>}
        {children}
      </div>
      <span className="tc-riga-ambito">{ambito}</span>
    </li>
  );
}

export function CartaAttivita({ attivita }: Readonly<{ attivita: EventoDto }>) {
  return (
    <RigaAttivita
      data={attivita.data}
      titolo={attivita.titolo}
      href={`/eventi/${attivita.slug}`}
      testo={attivita.descrizione ? riassunto(soloTesto(attivita.descrizione), 220) : undefined}
      ambito={ambitoDi(attivita.titolo)}
    >
      <Allegati attivita={attivita} />
    </RigaAttivita>
  );
}

export function CartaNews({
  news,
  nomeProprio,
}: Readonly<{ news: ApprofondimentoDto; nomeProprio: string }>) {
  const commento = riassunto(soloTesto(news.contenuto), 420);
  const indirizzo = news.urlEsterna || `${baseSito()}/approfondimenti/${news.slug}`;
  return (
    <li className="tc-carta">
      <div className="tc-carta-testa">
        <span className="tc-voce-meta tc-maiuscolo">
          {[news.fonte, giorno(news.data)].filter(Boolean).join(" · ")}
        </span>
        <a className="tc-carta-titolo" href={`/approfondimenti/${news.slug}`}>{news.titolo}</a>
        {news.urlEsterna && (
          <a className="tc-leggi" href={news.urlEsterna} target="_blank" rel="noopener noreferrer">
            Leggi l&apos;articolo ↗
          </a>
        )}
      </div>
      <div className="tc-commento">
        {commento && (
          <>
            <p className="tc-occhiello">Il commento di {nomeProprio}</p>
            <p>{commento}</p>
          </>
        )}
        <a className="tc-pillola" href={linkWhatsApp(news.titolo, indirizzo)} target="_blank" rel="noopener noreferrer">
          Condividi su WhatsApp
        </a>
      </div>
    </li>
  );
}
