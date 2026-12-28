import { api } from "@/lib/api";
import type { ApprofondimentoDto, EventoDto } from "@/lib/api";
import type { SiteProfile } from "@/lib/site";
import {
  Allegati,
  CartaNews,
  RigaAttivita,
  baseSito,
  giorno,
  htmlDi,
  linkWhatsApp,
  paragrafi,
  riassunto,
} from "./Carte";
import { MediaAttivita } from "./Media";
import { ElencoVoci, LinkInterventi, dataSeduta, frammentiPubblicati, titoloDaPunto, vociAttivita } from "./Consiglio";

/**
 * Pagine interne del tema "consigliere": elenchi completi e dettagli di
 * attività e news, con le stesse schede del pannello della home.
 */

const PER_PAGINA = 12;

function nomeProprio(site: SiteProfile): string {
  return (site.name || "").split(" ")[0] || "me";
}

function Paginazione({ base, pagina, pagine }: Readonly<{ base: string; pagina: number; pagine: number }>) {
  if (pagine <= 1) return null;
  return (
    <nav className="pager" aria-label="Pagine">
      {pagina > 0 ? (
        <a className="btn solid" href={pagina === 1 ? base : `${base}${base.includes("?") ? "&" : "?"}page=${pagina - 1}`}>← Più recenti</a>
      ) : <span />}
      <span>Pagina {pagina + 1} di {pagine}</span>
      {pagina + 1 < pagine ? (
        <a className="btn solid" href={`${base}${base.includes("?") ? "&" : "?"}page=${pagina + 1}`}>Meno recenti →</a>
      ) : <span />}
    </nav>
  );
}

/* ── Elenchi ───────────────────────────────────────────────── */

export async function ElencoAttivita({ pagina }: Readonly<{ pagina: number }>) {
  // Attività e interventi in Consiglio stanno in un elenco solo: si uniscono e
  // si impaginano qui.
  const tutte = await vociAttivita();
  const pagine = Math.ceil(tutte.length / PER_PAGINA);
  const voci = tutte.slice(pagina * PER_PAGINA, (pagina + 1) * PER_PAGINA);
  return (
    <section className="sec interna">
      <div className="wrap">
        <p className="eyebrow">Attività</p>
        <h1>In aula e fuori</h1>
        {voci.length > 0 ? (
          <ElencoVoci voci={voci} />
        ) : (
          <p className="vuoto">Le attività compariranno qui appena pubblicate.</p>
        )}
        <Paginazione base="/eventi" pagina={pagina} pagine={pagine} />
      </div>
    </section>
  );
}

/** Categorie che hanno almeno una notizia pubblicata: solo queste diventano filtri. */
async function categorieConNews(): Promise<Array<{ slug: string; name: string }>> {
  try {
    const tutte = (await api.categories.list()).slice(0, 24);
    const piene = await Promise.all(
      tutte.map(async (c) => {
        try {
          const r = await api.approfondimenti.list({ page: 0, size: 1, category: c.slug });
          return (r.items?.length ?? 0) > 0 ? { slug: c.slug, name: c.name } : null;
        } catch {
          return null;
        }
      }),
    );
    return piene.filter((c): c is { slug: string; name: string } => c !== null);
  } catch {
    return [];
  }
}

export async function ElencoNews({
  site,
  pagina,
  categoria,
}: Readonly<{ site: SiteProfile; pagina: number; categoria?: string }>) {
  let voci: ApprofondimentoDto[] = [];
  let pagine = 0;
  const categorie = await categorieConNews();
  // Una categoria sconosciuta o ormai vuota non filtra: si mostra tutto.
  const scelta = categoria && categorie.some((c) => c.slug === categoria) ? categoria : undefined;
  try {
    const res = await api.approfondimenti.list({ page: pagina, size: PER_PAGINA, category: scelta });
    voci = res.items ?? [];
    pagine = res.totalPages ?? 0;
  } catch {
    // backend non raggiungibile: si mostra l'elenco vuoto
  }
  return (
    <section className="sec interna">
      <div className="wrap">
        <p className="eyebrow">News</p>
        <h1>Notizie, eventi e il mio commento</h1>
        {categorie.length > 0 && (
          <nav className="filtri" aria-label="Filtra per categoria">
            <a href="/approfondimenti" aria-current={scelta ? undefined : "page"}>Tutte</a>
            {categorie.map((c) => (
              <a key={c.slug} href={`/approfondimenti?category=${encodeURIComponent(c.slug)}`}
                aria-current={scelta === c.slug ? "page" : undefined}>
                {c.name}
              </a>
            ))}
          </nav>
        )}
        {voci.length > 0 ? (
          <div className="pstack">
            {voci.map((n) => <CartaNews key={n.slug} news={n} nomeProprio={nomeProprio(site)} />)}
          </div>
        ) : (
          <p className="vuoto">Le notizie compariranno qui appena pubblicate.</p>
        )}
        <Paginazione base={scelta ? `/approfondimenti?category=${encodeURIComponent(scelta)}` : "/approfondimenti"} pagina={pagina} pagine={pagine} />
      </div>
    </section>
  );
}

/* ── Dettagli ──────────────────────────────────────────────── */

export async function DettaglioAttivita({ attivita }: Readonly<{ attivita: EventoDto }>) {
  const frammenti = await frammentiPubblicati(attivita.id);
  const corpo = htmlDi(attivita.contenuto);
  return (
    <section className="sec interna">
      <article className="wrap">
        <p className="eyebrow"><a href="/#attivita">Attività</a></p>
        <h1>{attivita.titolo}</h1>
        <p className="meta">{[giorno(attivita.data), attivita.luogo].filter(Boolean).join(" · ")}</p>
        <div className="story">
          {paragrafi(attivita.descrizione).map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
          {corpo && <div dangerouslySetInnerHTML={{ __html: corpo }} />}
        </div>
        <Allegati attivita={attivita} />
        <MediaAttivita attivita={attivita} />

        {frammenti.length > 0 && (
          <>
            <h2>Dal Consiglio comunale</h2>
            <div>
              {frammenti.map((f) => (
                <RigaAttivita
                  key={f.id}
                  data={dataSeduta(f.sedutaData)}
                  titolo={f.sintesi?.titolo || titoloDaPunto(f.puntoOdg)}
                  testo={f.sintesi?.descrizione || undefined}
                  ambito="In Consiglio"
                >
                  <LinkInterventi frammenti={[f]} />
                </RigaAttivita>
              ))}
            </div>
            <p className="more">Le parole esatte sono nel video della seduta.</p>
          </>
        )}

        <p className="more"><a href="/eventi">Tutte le attività</a></p>
      </article>
    </section>
  );
}

export function DettaglioNews({ site, news }: Readonly<{ site: SiteProfile; news: ApprofondimentoDto }>) {
  const commento = paragrafi(news.contenuto);
  const indirizzo = news.urlEsterna || `${baseSito()}/approfondimenti/${news.slug}`;
  const autore = nomeProprio(site);
  return (
    <section className="sec interna">
      <div className="wrap">
        <p className="eyebrow"><a href="/#news">News</a></p>
        <div className="pstack">
          <article className="pcard">
            <div className="pa">
              <span className="tag">{[news.fonte, giorno(news.data)].filter(Boolean).join(" · ")}</span>
              <h1>{news.titolo}</h1>
              {news.urlEsterna && (
                <a className="read" href={news.urlEsterna} target="_blank" rel="noopener noreferrer">
                  Leggi l&apos;articolo <span aria-hidden="true">↗</span>
                </a>
              )}
            </div>
            <div className="pc">
              {commento.length > 0 && (
                <>
                  <span className="lab">Il commento di {autore}</span>
                  {commento.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
                </>
              )}
              <a
                className="wa"
                href={linkWhatsApp(news.titolo, indirizzo, riassunto(commento.join(" "), 420), autore)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Condividi su WhatsApp
              </a>
            </div>
          </article>
        </div>
        <p className="more"><a href="/approfondimenti">Tutte le news</a></p>
      </div>
    </section>
  );
}
