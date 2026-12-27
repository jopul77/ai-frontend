import { api } from "@/lib/api";
import type { ApprofondimentoDto, EventoDto } from "@/lib/api";
import type { SiteProfile } from "@/lib/site";
import {
  Allegati,
  CartaNews,
  baseSito,
  giorno,
  htmlDi,
  linkWhatsApp,
  paragrafi,
  riassunto,
} from "./Carte";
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
    <nav className="tc-paginazione" aria-label="Pagine">
      {pagina > 0 ? (
        <a className="tc-pillola tc-scura" href={pagina === 1 ? base : `${base}?page=${pagina - 1}`}>← Più recenti</a>
      ) : <span />}
      <span className="tc-voce-meta">Pagina {pagina + 1} di {pagine}</span>
      {pagina + 1 < pagine ? (
        <a className="tc-pillola tc-scura" href={`${base}?page=${pagina + 1}`}>Meno recenti →</a>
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
    <div className="tc-piena tc-interna">
      <div className="tc-dentro tc-colonna">
        <p className="tc-occhiello">Attività in Comune</p>
        <h1 className="tc-titolo">In aula e fuori</h1>
        {voci.length > 0 ? (
          <ElencoVoci voci={voci} />
        ) : (
          <p className="tc-vuoto">Le attività compariranno qui appena pubblicate.</p>
        )}
        <Paginazione base="/eventi" pagina={pagina} pagine={pagine} />
      </div>
    </div>
  );
}

export async function ElencoNews({ site, pagina }: Readonly<{ site: SiteProfile; pagina: number }>) {
  let voci: ApprofondimentoDto[] = [];
  let pagine = 0;
  try {
    const res = await api.approfondimenti.list({ page: pagina, size: PER_PAGINA });
    voci = res.items ?? [];
    pagine = res.totalPages ?? 0;
  } catch {
    // backend non raggiungibile: si mostra l'elenco vuoto
  }
  return (
    <div className="tc-piena tc-interna">
      <div className="tc-dentro tc-colonna">
        <p className="tc-occhiello">News</p>
        <h1 className="tc-titolo">Notizie, eventi e il mio commento</h1>
        {voci.length > 0 ? (
          <ul className="tc-elenco">
            {voci.map((n) => <CartaNews key={n.slug} news={n} nomeProprio={nomeProprio(site)} />)}
          </ul>
        ) : (
          <p className="tc-vuoto">Le notizie compariranno qui appena pubblicate.</p>
        )}
        <Paginazione base="/approfondimenti" pagina={pagina} pagine={pagine} />
      </div>
    </div>
  );
}

/* ── Dettagli ──────────────────────────────────────────────── */

export async function DettaglioAttivita({ attivita }: Readonly<{ attivita: EventoDto }>) {
  const frammenti = await frammentiPubblicati(attivita.id);
  const corpo = htmlDi(attivita.contenuto);
  return (
    <div className="tc-piena tc-interna">
      <article className="tc-dentro tc-colonna">
        <p className="tc-occhiello">
          <a href="/#attivita">Attività in Comune</a>
        </p>
        <h1 className="tc-titolo">{attivita.titolo}</h1>
        <p className="tc-voce-meta tc-maiuscolo">
          {[giorno(attivita.data), attivita.luogo].filter(Boolean).join(" · ")}
        </p>
        {attivita.descrizione && (
          <div className="tc-testo tc-sommario">
            {paragrafi(attivita.descrizione).map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
          </div>
        )}
        {corpo && <div className="tc-testo tc-corpo" dangerouslySetInnerHTML={{ __html: corpo }} />}
        <Allegati attivita={attivita} />

        {frammenti.length > 0 && (
          <section className="tc-frammenti">
            <h2>Dal Consiglio comunale</h2>
            <ul className="tc-elenco">
              {frammenti.map((f) => (
                <li key={f.id} className="tc-carta">
                  <div className="tc-carta-testa">
                    <span className="tc-voce-meta tc-maiuscolo">{giorno(dataSeduta(f.sedutaData))}</span>
                    <p className="tc-punto">{titoloDaPunto(f.puntoOdg)}</p>
                    {f.testo && <p>{riassunto(f.testo, 420)}</p>}
                    <LinkInterventi frammenti={[f]} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="tc-nota">Trascrizione automatica della seduta, non rivista.</p>
          </section>
        )}

        <p className="tc-ritorno">
          <a className="tc-pillola tc-scura" href="/eventi">Tutte le attività</a>
        </p>
      </article>
    </div>
  );
}

export function DettaglioNews({ site, news }: Readonly<{ site: SiteProfile; news: ApprofondimentoDto }>) {
  const commento = paragrafi(news.contenuto);
  const indirizzo = news.urlEsterna || `${baseSito()}/approfondimenti/${news.slug}`;
  return (
    <div className="tc-piena tc-interna">
      <article className="tc-dentro tc-colonna">
        <p className="tc-occhiello">
          <a href="/#news">News</a>
        </p>
        <h1 className="tc-titolo">{news.titolo}</h1>
        <div className="tc-carta">
          <div className="tc-carta-testa">
            <span className="tc-voce-meta tc-maiuscolo">
              {[news.fonte, giorno(news.data)].filter(Boolean).join(" · ")}
            </span>
            {news.urlEsterna && (
              <a className="tc-leggi" href={news.urlEsterna} target="_blank" rel="noopener noreferrer">
                Leggi l&apos;articolo ↗
              </a>
            )}
          </div>
          <div className="tc-commento">
            {commento.length > 0 && (
              <>
                <p className="tc-occhiello">Il commento di {nomeProprio(site)}</p>
                {commento.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
              </>
            )}
            <a className="tc-pillola" href={linkWhatsApp(news.titolo, indirizzo)} target="_blank" rel="noopener noreferrer">
              Condividi su WhatsApp
            </a>
          </div>
        </div>
        <p className="tc-ritorno">
          <a className="tc-pillola tc-scura" href="/approfondimenti">Tutte le news</a>
        </p>
      </article>
    </div>
  );
}
