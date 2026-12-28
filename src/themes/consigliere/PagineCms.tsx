import { deserializeBlocks, isBlockContent } from "@/components/admin/builder/types";
import { BloccoContatti } from "./Contatti";
import { paragrafi } from "./Carte";

/**
 * Pagine del CMS nel formato del tema: le stesse sezioni della home
 * (chiara, blu notte, cobalto), con gli stessi titoli e lo stesso passo.
 * Dai contenuti a blocchi il tema legge i blocchi Hero (apertura in cima),
 * Testo e Immagine.
 */

/** Parte di una pagina: testo formattato oppure immagine. */
type Parte = { tipo: "testo"; html: string } | { tipo: "immagine"; src: string; alt: string };

function parti(contenuto: string | null | undefined): Parte[] {
  if (!contenuto) return [];
  if (!isBlockContent(contenuto)) return [{ tipo: "testo", html: contenuto }];
  const out: Parte[] = [];
  for (const b of deserializeBlocks(contenuto)) {
    const p = b.props as { html?: string; src?: string; alt?: string };
    if (b.type === "text" && p.html?.trim()) out.push({ tipo: "testo", html: p.html });
    if (b.type === "image" && p.src?.trim()) out.push({ tipo: "immagine", src: p.src.trim(), alt: p.alt ?? "" });
  }
  return out;
}

/** Dati dell'apertura: il primo blocco Hero della pagina. */
export interface DatiApertura {
  titolo: string;
  testo: string;
  immagine: string;
  pulsante: string;
  indirizzo: string;
}

export function aperturaDi(contenuto: string | null | undefined): DatiApertura | null {
  if (!contenuto || !isBlockContent(contenuto)) return null;
  const blocco = deserializeBlocks(contenuto).find((b) => b.type === "hero");
  if (!blocco) return null;
  const p = blocco.props as { title?: string; subtitle?: string; bgImage?: string; ctaText?: string; ctaUrl?: string };
  const titolo = (p.title ?? "").trim();
  if (!titolo) return null;
  return {
    titolo,
    testo: (p.subtitle ?? "").trim(),
    immagine: (p.bgImage ?? "").trim(),
    pulsante: (p.ctaText ?? "").trim(),
    indirizzo: (p.ctaUrl ?? "").trim(),
  };
}

/**
 * Apertura in cima alla pagina, nella forma di quella della home: titolo e
 * testo a sinistra, immagine a destra. Si crea con un blocco Hero; senza
 * blocco Hero la pagina comincia direttamente dal contenuto.
 */
export function Apertura({ contenuto }: Readonly<{ contenuto: string | null | undefined }>) {
  const a = aperturaDi(contenuto);
  if (!a) return null;
  return (
    <section className={a.immagine ? "hero" : "hero senza-img"}>
      <div className="hero-txt">
        <h1>{a.titolo}</h1>
        {a.testo && <p className="lead">{a.testo}</p>}
        {a.pulsante && a.indirizzo && (
          <div className="btns">
            <a className="btn pri" href={a.indirizzo}>{a.pulsante}</a>
          </div>
        )}
      </div>
      {a.immagine && (
        <div className="hero-img">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.immagine} alt="" />
        </div>
      )}
    </section>
  );
}

/** Riquadri: blocchi separati da riga vuota; la prima riga è il titolo. */
export function riquadri(contenuto: string | null | undefined): { titolo: string; testo: string }[] {
  const html = parti(contenuto)
    .map((p) => (p.tipo === "testo" ? p.html : ""))
    .join("\n\n");
  const blocchi = html
    .replace(/<\/(p|div|h[1-6])>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);
  const out: { titolo: string; testo: string }[] = [];
  for (let i = 0; i < blocchi.length; i++) {
    const righe = blocchi[i].split("\n").map((r) => r.trim()).filter(Boolean);
    if (righe.length > 1) {
      out.push({ titolo: righe[0], testo: righe.slice(1).join(" ") });
    } else if (i + 1 < blocchi.length) {
      // titolo e testo in due paragrafi distinti
      out.push({ titolo: righe[0], testo: blocchi[i + 1].replace(/\n/g, " ") });
      i++;
    }
  }
  return out.slice(0, 6);
}

function Corpo({ contenuto }: Readonly<{ contenuto: string | null | undefined }>) {
  const elenco = parti(contenuto);
  if (elenco.length === 0) return null;
  return (
    <div className="story">
      {elenco.map((p, i) =>
        p.tipo === "testo" ? (
          <div key={i} dangerouslySetInnerHTML={{ __html: p.html }} />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={p.src} alt={p.alt} loading="lazy" />
        ),
      )}
    </div>
  );
}

/** Il titolo della sezione si omette quando l'apertura lo ha già detto. */
function ripetuto(titolo: string, contenuto: string | null | undefined): boolean {
  return aperturaDi(contenuto)?.titolo.trim().toLowerCase() === titolo.trim().toLowerCase();
}

/** Pagina generica: sezione chiara con etichetta, titolo e testo. */
export function PaginaTema({
  etichetta,
  titolo,
  contenuto,
  avviso,
}: Readonly<{ etichetta?: string; titolo: string; contenuto?: string | null; avviso?: string }>) {
  return (
    <>
      <Apertura contenuto={contenuto} />
      <section className="sec soft interna">
        <div className="wrap">
          {etichetta && <p className="eyebrow">{etichetta}</p>}
          {!ripetuto(titolo, contenuto) && (aperturaDi(contenuto) ? <h2>{titolo}</h2> : <h1>{titolo}</h1>)}
          <Corpo contenuto={contenuto} />
          {avviso && <p className="vuoto">{avviso}</p>}
          <p className="more"><a href="/">Torna alla home</a></p>
        </div>
      </section>
    </>
  );
}

/** "Chi sono": come la sezione della home, con l'invito a scrivere. */
export function PaginaChiSono({ titolo, contenuto }: Readonly<{ titolo: string; contenuto?: string | null }>) {
  return (
    <>
      <Apertura contenuto={contenuto} />
      <section className="sec soft interna" id="bio">
        <div className="wrap">
          <p className="eyebrow">Chi sono</p>
          {aperturaDi(contenuto) ? <h2>{titolo}</h2> : <h1>{titolo}</h1>}
          <div className="story">
            {paragrafi(contenuto).map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
          </div>
          <p className="ask">
            <span>Vuoi darmi una mano?</span>
            <a className="btn solid" href="/#contatti">Scrivimi</a>
          </p>
        </div>
      </section>
    </>
  );
}

/** "Perché mi impegno": sezione blu notte con un riquadro per ragione. */
export function PaginaImpegni({ titolo, contenuto }: Readonly<{ titolo: string; contenuto?: string | null }>) {
  return (
    <>
      <Apertura contenuto={contenuto} />
      <section className="sec navy interna" id="ragioni">
        <div className="wrap">
          {!ripetuto(titolo, contenuto) && (aperturaDi(contenuto) ? <h2>{titolo}</h2> : <h1>{titolo}</h1>)}
          <div className="why">
            {riquadri(contenuto).map((r) => (
              <div key={r.titolo}>
                <h3>{r.titolo}</h3>
                <p>{r.testo}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}

/** Contatti: eventuale testo del CMS, poi il blocco cobalto con il modulo. */
export function PaginaContatti({ contenuto }: Readonly<{ contenuto?: string | null }>) {
  return (
    <>
      {/* L'apertura della pagina ripeterebbe il testo del blocco: qui se ne usa solo la foto. */}
      <section className="sec cobalt" id="contatti">
        <BloccoContatti idPrefisso="pagina" foto={aperturaDi(contenuto)?.immagine || undefined} titoloPrincipale />
      </section>
      {parti(contenuto).length > 0 && (
        <section className="sec soft interna">
          <div className="wrap">
            <h2>Come raggiungermi</h2>
            <Corpo contenuto={contenuto} />
          </div>
        </section>
      )}
    </>
  );
}

/** Pagina del CMS secondo lo slug: le tre pagine della home hanno la loro forma. */
export function PaginaPerSlug({
  slug,
  titolo,
  contenuto,
}: Readonly<{ slug: string; titolo: string; contenuto?: string | null }>) {
  if (slug === "chi-sono") return <PaginaChiSono titolo={titolo} contenuto={contenuto} />;
  if (slug === "impegni") return <PaginaImpegni titolo={titolo} contenuto={contenuto} />;
  if (slug === "contatti") return <PaginaContatti contenuto={contenuto} />;
  return <PaginaTema titolo={titolo} contenuto={contenuto} />;
}
