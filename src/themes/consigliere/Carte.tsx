import type { ApprofondimentoDto, EventoDto } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media-url";
import { tipoAttivita } from "@/lib/tipo-attivita";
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

/** Indirizzo della prima immagine di un contenuto a blocchi, se c'è. */
export function primaImmagine(contenuto: string | null | undefined): string | null {
  if (!contenuto || !isBlockContent(contenuto)) return null;
  for (const b of deserializeBlocks(contenuto)) {
    const src = b.type === "image" ? String((b.props as { src?: string }).src ?? "").trim() : "";
    if (src) return src;
  }
  return null;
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

/**
 * Anteprima che si chiude alla fine di una frase intera, senza puntini; se la prima frase è
 * più lunga del limite, si accorcia a fine parola come {@link riassunto}.
 */
export function riassuntoAFrasi(testo: string, max = 260): string {
  const t = testo.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const dentro = t.slice(0, max);
  const fine = Math.max(dentro.lastIndexOf(". "), dentro.lastIndexOf("! "), dentro.lastIndexOf("? "));
  return fine > max / 3 ? dentro.slice(0, fine + 1) : riassunto(t, max);
}

/** Testo in cui la ricerca dell'elenco cerca: minuscolo e senza accenti. */
export function perRicerca(...parti: Array<string | null | undefined>): string {
  return parti.filter(Boolean).join(" ").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Indirizzo pubblico del sito, senza barra finale ("" se non configurato). */
export function baseSito(): string {
  return (process.env.SITE_URL || process.env.AUTH_URL || "").replace(/\/$/, "");
}

/**
 * Testo condiviso su WhatsApp. Se c'è un commento, è la prima cosa che si legge: chi riceve
 * il messaggio vede subito le parole di chi commenta, poi la notizia a cui si riferiscono.
 */
export function linkWhatsApp(titolo: string, indirizzo: string, commento?: string, autore?: string): string {
  const parti = commento
    ? [`${autore ? `Il commento di ${autore}` : "Il commento"}:\n${commento}`, `Sulla notizia: «${titolo}»`, indirizzo]
    : [titolo, indirizzo];
  return `https://wa.me/?text=${encodeURIComponent(parti.filter(Boolean).join("\n\n"))}`;
}

/**
 * Condivisione su Facebook. Facebook non accetta un testo già scritto: mostra titolo e
 * descrizione della pagina condivisa. Per questo, quando c'è un commento, si condivide la
 * pagina del sito, la cui descrizione comincia proprio dal commento.
 */
export function linkFacebook(indirizzo: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(indirizzo)}`;
}

/* ── Schede ────────────────────────────────────────────────── */

/** Link a video e documenti di un'attività; nulla se non ce ne sono. */
export function Allegati({ attivita }: Readonly<{ attivita: EventoDto }>) {
  const documenti = (attivita.documenti ?? [])
    .map((d) => ({ id: d.id, url: resolveMediaUrl(d) }))
    .filter((d): d is { id: number; url: string } => Boolean(d.url));
  if (!attivita.videoUrl && documenti.length === 0) return null;
  return (
    <p className="files">
      {attivita.videoUrl && (
        <a className="link" href={attivita.videoUrl} target="_blank" rel="noopener noreferrer"
          aria-label={`Guarda il video: ${attivita.titolo} (si apre in una nuova scheda)`}>Guarda il video</a>
      )}
      {documenti.map((d) => (
        <a key={d.id} className="link" href={d.url} target="_blank" rel="noopener noreferrer"
          aria-label={`Apri il PDF di: ${attivita.titolo} (si apre in una nuova scheda)`}>Apri il PDF</a>
      ))}
    </p>
  );
}

/** Atti che si discutono in aula: servono a distinguere "In Consiglio" da "Sul territorio". */
const ATTI_CONSILIARI = /^(interrogazion|interpellanz|mozion|ordine del giorno|question time|emendament|delibera)/i;

export function ambitoDi(titolo: string): string {
  return ATTI_CONSILIARI.test(titolo.trim()) ? "In Consiglio" : "Sul territorio";
}

/** Riga di attività: data a sinistra, titolo e una riga di testo al centro, ambito a destra. */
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
    <article className="row" data-voce="" data-tipi={ambito} data-anno={data.slice(0, 4)} data-testo={perRicerca(titolo, testo, ambito, giorno(data))}>
      <time dateTime={data.slice(0, 10)}>{giorno(data)}</time>
      <div>
        <h3>{href ? <a href={href}>{titolo}</a> : titolo}</h3>
        {testo && <p>{testo}</p>}
        {children}
      </div>
      <span className="tag">{ambito}</span>
    </article>
  );
}

export function CartaAttivita({ attivita }: Readonly<{ attivita: EventoDto }>) {
  // Nell'elenco il testo è un'anteprima: quando è accorciato, un link porta alla pagina intera.
  const intero = attivita.descrizione ? soloTesto(attivita.descrizione) : "";
  const anteprima = riassuntoAFrasi(intero, 260);
  return (
    <RigaAttivita
      data={attivita.data}
      titolo={attivita.titolo}
      href={`/eventi/${attivita.slug}`}
      testo={anteprima || undefined}
      ambito={tipoAttivita(attivita)}
    >
      {(attivita.relatori ?? []).length > 0 && (
        <p className="con">Con {(attivita.relatori ?? []).map((r) => r.nome).join(", ")}</p>
      )}
      {anteprima.length < intero.length && (
        <p className="files">
          <a className="link" href={`/eventi/${attivita.slug}`} aria-label={`Leggi tutto: ${attivita.titolo}`}>Leggi tutto</a>
        </p>
      )}
      <Allegati attivita={attivita} />
    </RigaAttivita>
  );
}

export function CartaNews({
  news,
  nomeProprio,
}: Readonly<{ news: ApprofondimentoDto; nomeProprio: string }>) {
  const commento = riassunto(soloTesto(news.contenuto), 420);
  // Con un commento si condivide la pagina del sito, dove il commento si legge per intero
  // insieme al collegamento all'articolo; senza, direttamente l'articolo.
  const pagina = `${baseSito()}/approfondimenti/${news.slug}`;
  const indirizzo = commento ? pagina : news.urlEsterna || pagina;
  return (
    <article className="pcard" data-voce="" data-anno={(news.data ?? "").slice(0, 4)} data-tipi={(news.categories ?? []).map((c) => c.name).join("|")}
      data-testo={perRicerca(news.titolo, soloTesto(news.contenuto), news.fonte ?? "", (news.categories ?? []).map((c) => c.name).join(" "))}>
      <div className="pa">
        <span className="tag">{[news.fonte, giorno(news.data), ...(news.categories ?? []).map((c) => c.name)].filter(Boolean).join(" · ")}</span>
        <h3>
          <a href={`/approfondimenti/${news.slug}`} style={{ textDecoration: "none" }}>{news.titolo}</a>
        </h3>
        {news.urlEsterna && (
          <a className="read" href={news.urlEsterna} target="_blank" rel="noopener noreferrer">
            Leggi l&apos;articolo <span aria-hidden="true">↗</span>
          </a>
        )}
      </div>
      <div className="pc">
        {commento && (
          <>
            <span className="lab">Il commento di {nomeProprio}</span>
            <p>{commento}</p>
          </>
        )}
        <a className="wa" href={linkWhatsApp(news.titolo, indirizzo, commento, nomeProprio)} target="_blank" rel="noopener noreferrer">
          Condividi su WhatsApp
        </a>
        <a className="wa" href={linkFacebook(indirizzo)} target="_blank" rel="noopener noreferrer">
          Condividi su Facebook
        </a>
      </div>
    </article>
  );
}
