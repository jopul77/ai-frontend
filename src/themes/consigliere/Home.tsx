import { api } from "@/lib/api";
import type { ApprofondimentoDto, PageDto } from "@/lib/api";
import type { SiteProfile } from "@/lib/site";
import { isModuleEnabled } from "@/lib/site";
import { resolveImageUrl } from "@/lib/media-url";
import { isBlockContent } from "@/components/admin/builder/types";
import { PageRenderer } from "@/components/PageRenderer";
import { Pannello } from "./Pannello";
import type { SchedaPannello } from "./Pannello";
import { CartaNews, htmlDi, paragrafi } from "./Carte";
import { ElencoVoci, vociAttivita } from "./Consiglio";
import { BloccoContatti } from "./Contatti";
import type { VoceAttivita } from "./Consiglio";

/**
 * Home del tema "consigliere".
 *
 * I testi arrivano dalle pagine del CMS, così si modificano dall'area admin:
 *   - "homepage": il titolo è il titolo d'apertura, il contenuto è il testo
 *     introduttivo, l'immagine in evidenza è il ritratto;
 *   - "chi-sono": titolo e testo della sezione di presentazione;
 *   - "impegni": un paragrafo per scheda; la prima riga è il titolo della scheda.
 * Le pagine mancanti vengono saltate, tranne l'apertura che mostra segnaposto.
 *
 * Attività, news e contatti non stanno nello scorrimento della home: si aprono
 * nel pannello a schede (vedi {@link Pannello}), agli indirizzi /#attivita,
 * /#news e /#contatti. Elenchi completi e dettagli restano alle loro pagine.
 */

const QUANTE_VOCI = 12;

async function pagina(slug: string): Promise<PageDto | null> {
  try {
    return await api.pages.bySlug(slug);
  } catch {
    return null;
  }
}

async function ultimeNews(): Promise<ApprofondimentoDto[]> {
  try {
    return (await api.approfondimenti.list({ size: QUANTE_VOCI })).items ?? [];
  } catch {
    return [];
  }
}

/** Schede "impegni": blocchi separati da riga vuota; prima riga = titolo. */
function schede(contenuto: string | null | undefined): { titolo: string; testo: string }[] {
  const blocchi = htmlDi(contenuto)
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

export async function ConsigliereHome({ site }: Readonly<{ site: SiteProfile }>) {
  const conAttivita = isModuleEnabled(site, "eventi");
  const conNews = isModuleEnabled(site, "pressSearch") || isModuleEnabled(site, "approfondimenti");

  const [home, chiSono, impegni, attivita, news] = await Promise.all([
    pagina("homepage"),
    pagina("chi-sono"),
    pagina("impegni"),
    conAttivita ? vociAttivita() : Promise.resolve([] as VoceAttivita[]),
    conNews ? ultimeNews() : Promise.resolve([]),
  ]);

  const nome = site.name || "Il tuo nome";
  const ritratto = resolveImageUrl(home?.featuredMedia);
  const intro = paragrafi(home?.content);
  const listaSchede = schede(impegni?.content);
  const nomeProprio = nome.split(" ")[0];

  const schedePannello: SchedaPannello[] = [];
  if (conAttivita) {
    schedePannello.push({
      id: "attivita",
      etichetta: "Attività",
      contenuto: (
        <div className="tc-dentro tc-colonna">
          <p className="tc-occhiello">Attività in Comune</p>
          <h2 className="tc-titolo">In aula e fuori</h2>
          {attivita.length > 0 ? (
            <ElencoVoci voci={attivita.slice(0, QUANTE_VOCI)} />
          ) : (
            <p className="tc-vuoto">Le attività compariranno qui appena pubblicate.</p>
          )}
          <a className="tc-pillola tc-scura" href="/eventi">Tutte le attività</a>
          <p className="tc-altro">
            Vuoi saperne di più? <a href="#contatto">Contattami</a>
          </p>
        </div>
      ),
    });
  }
  if (conNews) {
    schedePannello.push({
      id: "news",
      etichetta: "News",
      contenuto: (
        <div className="tc-dentro tc-colonna">
          <p className="tc-occhiello">News</p>
          <h2 className="tc-titolo">Notizie, eventi e il mio commento</h2>
          {news.length > 0 ? (
            <ul className="tc-elenco">
              {news.map((n) => <CartaNews key={n.slug} news={n} nomeProprio={nomeProprio} />)}
            </ul>
          ) : (
            <p className="tc-vuoto">Le notizie compariranno qui appena pubblicate.</p>
          )}
          <a className="tc-pillola tc-scura" href="/approfondimenti">Tutte le news</a>
        </div>
      ),
    });
  }
  // La voce "Contatti" del menu porta alla sezione in fondo alla home (#contatti);
  // la scheda del pannello ha un indirizzo suo (#contatto).
  schedePannello.push({
    id: "contatto",
    etichetta: "Contatti",
    contenuto: (
      <div className="tc-cobalto tc-riquadro">
        <BloccoContatti idPrefisso="pannello" />
      </div>
    ),
  });

  return (
    <div className="tc-piena">
      {/* Apertura */}
      <section className="tc-apertura">
        <div className="tc-dentro tc-apertura-griglia">
          <div>
            <p className="tc-firma">{nome}</p>
            {site.description && <p className="tc-occhiello">{site.description}</p>}
            <h1 className="tc-titolo">{home?.title || "[Titolo di apertura]"}</h1>
            <p className="tc-intro">
              {intro.length > 0
                ? intro.join(" ")
                : "[Testo di apertura: si scrive nella pagina «homepage» dell'area admin.]"}
            </p>
            <div className="tc-pillole">
              {chiSono && <a className="tc-pillola tc-piena-bianca" href="#chi-sono">Chi sono</a>}
              {conAttivita && <a className="tc-pillola" href="#attivita">Attività in Comune</a>}
              {conNews && <a className="tc-pillola" href="#news">News</a>}
            </div>
          </div>
          {ritratto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="tc-ritratto" src={ritratto} alt={`Ritratto di ${nome}`} />
          ) : (
            <div className="tc-ritratto" role="img" aria-label="Ritratto non ancora caricato" />
          )}
        </div>
      </section>

      {/* Chi sono */}
      {chiSono && (
        <section id="chi-sono" className="tc-sezione tc-chiara">
          <div className="tc-dentro tc-stretta">
            <p className="tc-occhiello">Chi sono</p>
            <h2 className="tc-titolo">{chiSono.title}</h2>
            {chiSono.content && isBlockContent(chiSono.content) ? (
              <PageRenderer content={chiSono.content} />
            ) : (
              <div className="tc-testo">
                {paragrafi(chiSono.content).map((p) => (
                  <p key={p.slice(0, 40)}>{p}</p>
                ))}
              </div>
            )}
            <p className="tc-chiedi">
              <span>Vuoi darmi una mano?</span>
              <a className="tc-pillola tc-piena-blu" href="#contatti">Scrivimi</a>
            </p>
          </div>
        </section>
      )}

      {/* Perché mi impegno */}
      {impegni && listaSchede.length > 0 && (
        <section className="tc-sezione tc-scura-sez">
          <div className="tc-dentro">
            <h2 className="tc-titolo">{impegni.title}</h2>
            <div className="tc-schede">
              {listaSchede.map((s) => (
                <article key={s.titolo} className="tc-scheda">
                  <h3>{s.titolo}</h3>
                  <p>{s.testo}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Contatti */}
      <section id="contatti" className="tc-sezione tc-cobalto">
        <BloccoContatti idPrefisso="home" />
      </section>

      <Pannello schede={schedePannello} />
    </div>
  );
}
