import { Filtro } from "./Filtro";
import { tipoAttivita } from "@/lib/tipo-attivita";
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
  linkFacebook,
  paragrafi,
  riassunto,
} from "./Carte";
import { MediaAttivita, RelatoriAttivita } from "./Media";
import { ElencoVoci, LinkInterventi, dataSeduta, frammentiPubblicati, titoloDaPunto, vociAttivita } from "./Consiglio";

/**
 * Pagine interne del tema "consigliere": elenchi completi e dettagli di
 * attività e news, con le stesse schede del pannello della home.
 */

const PER_PAGINA = 12;

function nomeProprio(site: SiteProfile): string {
  return (site.name || "").split(" ")[0] || "me";
}

/* ── Elenchi ───────────────────────────────────────────────── */

export async function ElencoAttivita({ pagina }: Readonly<{ pagina: number }>) {
  // Attività e interventi in Consiglio stanno in un elenco solo: si uniscono e
  // si impaginano qui.
  const voci = await vociAttivita();
  // Tutte le voci stanno nella pagina: ricerca e filtro per tipo lavorano sull'elenco intero.
  void pagina;
  const tipi: string[] = [];
  for (const v of voci) {
    const t = v.tipo === "attivita" ? tipoAttivita(v.attivita) : "In Consiglio";
    if (!tipi.includes(t)) tipi.push(t);
  }
  return (
    <section className="sec interna">
      <div className="wrap">
        <p className="eyebrow">Attività</p>
        <h1>In aula e fuori</h1>
        {voci.length > 0 ? (
          <Filtro nome="attività" tipi={tipi} iniziali={PER_PAGINA}>
            <ElencoVoci voci={voci} />
          </Filtro>
        ) : (
          <p className="vuoto">Le attività compariranno qui appena pubblicate.</p>
        )}
      </div>
    </section>
  );
}

/** Quante news si caricano nella pagina dell'elenco: ricerca e categorie lavorano su queste. */
const NEWS_IN_ELENCO = 200;

export async function ElencoNews({ site }: Readonly<{ site: SiteProfile; pagina?: number; categoria?: string }>) {
  let voci: ApprofondimentoDto[] = [];
  try {
    voci = (await api.approfondimenti.list({ page: 0, size: NEWS_IN_ELENCO })).items ?? [];
  } catch {
    // backend non raggiungibile: si mostra l'elenco vuoto
  }
  // Solo le categorie che hanno almeno una notizia diventano filtri.
  const categorie: string[] = [];
  for (const n of voci) for (const c of n.categories ?? []) if (!categorie.includes(c.name)) categorie.push(c.name);
  return (
    <section className="sec interna">
      <div className="wrap">
        <p className="eyebrow">News</p>
        <h1>Notizie, eventi e il mio commento</h1>
        {voci.length > 0 ? (
          <Filtro nome="notizie" tipi={categorie} iniziali={PER_PAGINA}>
            <div className="pstack">
              {voci.map((n) => <CartaNews key={n.slug} news={n} nomeProprio={nomeProprio(site)} />)}
            </div>
          </Filtro>
        ) : (
          <p className="vuoto">Le notizie compariranno qui appena pubblicate.</p>
        )}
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
        <RelatoriAttivita attivita={attivita} />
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
  const pagina = `${baseSito()}/approfondimenti/${news.slug}`;
  // Con un commento si condivide la pagina del sito, dove lo si legge per intero.
  const indirizzo = commento.length > 0 ? pagina : news.urlEsterna || pagina;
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
              <a className="wa" href={linkFacebook(indirizzo)} target="_blank" rel="noopener noreferrer">
                Condividi su Facebook
              </a>
            </div>
          </article>
        </div>
        <p className="more"><a href="/approfondimenti">Tutte le news</a></p>
      </div>
    </section>
  );
}
