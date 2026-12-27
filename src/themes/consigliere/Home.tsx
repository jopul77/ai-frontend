import { api } from "@/lib/api";
import type { ApprofondimentoDto, EventoDto, PageDto } from "@/lib/api";
import type { SiteProfile } from "@/lib/site";
import { isModuleEnabled } from "@/lib/site";
import { resolveImageUrl } from "@/lib/media-url";
import { isBlockContent } from "@/components/admin/builder/types";
import { PageRenderer } from "@/components/PageRenderer";

/**
 * Home del tema "consigliere".
 *
 * I testi arrivano dalle pagine del CMS, così si modificano dall'area admin:
 *   - "homepage": il titolo è il titolo d'apertura, il contenuto è il testo
 *     introduttivo, l'immagine in evidenza è il ritratto;
 *   - "chi-sono": titolo e testo della sezione di presentazione;
 *   - "impegni": un paragrafo per scheda; la prima riga è il titolo della scheda.
 * Le pagine mancanti vengono saltate, tranne l'apertura che mostra segnaposto.
 */

const QUANTE_VOCI = 4;

async function pagina(slug: string): Promise<PageDto | null> {
  try {
    return await api.pages.bySlug(slug);
  } catch {
    return null;
  }
}

async function ultimeAttivita(): Promise<EventoDto[]> {
  try {
    return (await api.eventi.list({ size: QUANTE_VOCI, filter: "all" })).items ?? [];
  } catch {
    return [];
  }
}

async function ultimeNews(): Promise<ApprofondimentoDto[]> {
  try {
    return (await api.approfondimenti.list({ size: QUANTE_VOCI })).items ?? [];
  } catch {
    return [];
  }
}

/** Testo semplice da un contenuto che può essere HTML. */
function soloTesto(contenuto: string | null | undefined): string {
  if (!contenuto || isBlockContent(contenuto)) return "";
  return contenuto
    .replace(/<\/(p|div|h[1-6]|li)>|<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function paragrafi(contenuto: string | null | undefined): string[] {
  return soloTesto(contenuto)
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/** Schede "impegni": blocchi separati da riga vuota; prima riga = titolo. */
function schede(contenuto: string | null | undefined): { titolo: string; testo: string }[] {
  if (!contenuto || isBlockContent(contenuto)) return [];
  const blocchi = contenuto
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

function giorno(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Rome" });
}

function riassunto(testo: string, max = 180): string {
  if (testo.length <= max) return testo;
  const taglio = testo.slice(0, max);
  return `${taglio.slice(0, Math.max(taglio.lastIndexOf(" "), 80))}…`;
}

export async function ConsigliereHome({ site }: Readonly<{ site: SiteProfile }>) {
  const conAttivita = isModuleEnabled(site, "eventi");
  const conNews = isModuleEnabled(site, "pressSearch") || isModuleEnabled(site, "approfondimenti");

  const [home, chiSono, impegni, attivita, news] = await Promise.all([
    pagina("homepage"),
    pagina("chi-sono"),
    pagina("impegni"),
    conAttivita ? ultimeAttivita() : Promise.resolve([]),
    conNews ? ultimeNews() : Promise.resolve([]),
  ]);

  const nome = site.name || "Il tuo nome";
  const ritratto = resolveImageUrl(home?.featuredMedia);
  const intro = paragrafi(home?.content);
  const listaSchede = schede(impegni?.content);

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
              {conAttivita && <a className="tc-pillola" href="/eventi">Attività in Comune</a>}
              {conNews && <a className="tc-pillola" href="/approfondimenti">News</a>}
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
          </div>
        </section>
      )}

      {/* Perché mi impegno */}
      {impegni && listaSchede.length > 0 && (
        <section className="tc-sezione tc-scura-sez">
          <div className="tc-dentro">
            <p className="tc-occhiello">{impegni.title}</p>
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

      {/* Attività */}
      {conAttivita && (
        <section className="tc-sezione">
          <div className="tc-dentro">
            <p className="tc-occhiello">Attività in Comune</p>
            <h2 className="tc-titolo">In aula e fuori</h2>
            {attivita.length > 0 ? (
              <ul className="tc-elenco">
                {attivita.map((a) => (
                  <li key={a.slug} className="tc-voce">
                    <span className="tc-voce-meta">
                      {giorno(a.data)}
                      {a.luogo ? ` · ${a.luogo}` : ""}
                    </span>
                    <a className="tc-voce-titolo" href={`/eventi/${a.slug}`}>{a.titolo}</a>
                    {a.descrizione && <p>{riassunto(soloTesto(a.descrizione))}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tc-vuoto">Le attività compariranno qui appena pubblicate.</p>
            )}
            <a className="tc-pillola tc-scura" href="/eventi">Tutte le attività</a>
          </div>
        </section>
      )}

      {/* News */}
      {conNews && (
        <section className="tc-sezione tc-chiara">
          <div className="tc-dentro">
            <p className="tc-occhiello">News</p>
            <h2 className="tc-titolo">Notizie, eventi e il mio commento</h2>
            {news.length > 0 ? (
              <ul className="tc-elenco">
                {news.map((n) => (
                  <li key={n.slug} className="tc-voce">
                    <span className="tc-voce-meta">{giorno(n.data)}</span>
                    <a className="tc-voce-titolo" href={`/approfondimenti/${n.slug}`}>{n.titolo}</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="tc-vuoto">Le notizie compariranno qui appena pubblicate.</p>
            )}
            <a className="tc-pillola tc-scura" href="/approfondimenti">Tutte le news</a>
          </div>
        </section>
      )}

      {/* Contatti */}
      <section className="tc-sezione tc-scura-sez">
        <div className="tc-dentro tc-stretta">
          <p className="tc-occhiello">Contatti</p>
          <h2 className="tc-titolo">Hai una segnalazione? Scrivimi, ti rispondo.</h2>
          <a className="tc-pillola tc-piena-bianca" href="/contatti">Scrivimi</a>
        </div>
      </section>
    </div>
  );
}
