import { Filtro } from "./Filtro";
import { tipoAttivita } from "@/lib/tipo-attivita";
import { Amici, amiciDi } from "./Amici";
import { api } from "@/lib/api";
import type { ApprofondimentoDto, PageDto } from "@/lib/api";
import type { SiteProfile } from "@/lib/site";
import { isModuleEnabled } from "@/lib/site";
import { resolveImageUrl } from "@/lib/media-url";
import { Pannello } from "./Pannello";
import type { SchedaPannello } from "./Pannello";
import { CartaNews, paragrafi, primaImmagine } from "./Carte";
import { ElencoVoci, vociAttivita } from "./Consiglio";
import type { VoceAttivita } from "./Consiglio";
import { BloccoContatti } from "./Contatti";
import { CartaRassegna, unisciNews } from "./Rassegna";
import type { VoceNews } from "./Rassegna";
import { mottoERuolo } from "./Shell";
import { aperturaDi, riquadri } from "./PagineCms";

/**
 * Home del tema "consigliere": apertura, chi sono, perché mi impegno,
 * contatti. Attività e news si aprono nel pannello a schede.
 *
 * I testi arrivano dalle pagine del CMS, così si modificano dall'area admin:
 *   - "homepage": il titolo è il titolo d'apertura, il contenuto è il testo
 *     introduttivo, il ritratto è l'immagine in evidenza o il primo blocco Immagine;
 *   - "chi-sono": titolo e testo della presentazione, un paragrafo per capoverso;
 *   - "impegni": il titolo è quello della sezione; un paragrafo per riquadro,
 *     con la prima riga come titolo del riquadro.
 * Le pagine mancanti vengono saltate, tranne l'apertura che mostra segnaposto.
 *
 * Indirizzi: /#attivita e /#news aprono il pannello, /#contatto apre la scheda
 * contatti del pannello, /#contatti porta alla sezione in fondo alla home.
 */

/** Quante voci mostrare in ogni scheda del pannello prima di "Mostra tutte". */
const QUANTE_VOCI = 12;
/** Quante news si caricano nel pannello: la ricerca lavora su queste. */
const NEWS_NEL_PANNELLO = 60;

/** Categorie presenti fra le news caricate. */
function categorieDelleNews(news: VoceNews[]): string[] {
  const out: string[] = [];
  for (const n of news) {
    if (n.tipo !== "articolo") continue;
    for (const c of n.news.categories ?? []) if (!out.includes(c.name)) out.push(c.name);
  }
  return out;
}

/** Tipi presenti fra le voci, nell'ordine in cui compaiono. */
function tipiDelleVoci(voci: VoceAttivita[]): string[] {
  const out: string[] = [];
  for (const v of voci) {
    const t = v.tipo === "attivita" ? tipoAttivita(v.attivita) : "In Consiglio";
    if (!out.includes(t)) out.push(t);
  }
  return out;
}

async function pagina(slug: string): Promise<PageDto | null> {
  try {
    return await api.pages.bySlug(slug);
  } catch {
    return null;
  }
}

async function ultimeNews(): Promise<VoceNews[]> {
  let articoli: ApprofondimentoDto[] = [];
  try {
    articoli = (await api.approfondimenti.list({ size: NEWS_NEL_PANNELLO })).items ?? [];
  } catch {
    // backend non raggiungibile: restano le voci della rassegna
  }
  // Le voci di rassegna pubblicate diventano news del CMS: stanno già fra gli articoli.
  return unisciNews(articoli, []).slice(0, NEWS_NEL_PANNELLO);
}

export async function ConsigliereHome({ site }: Readonly<{ site: SiteProfile }>) {
  const conAttivita = isModuleEnabled(site, "eventi");
  const conNews = isModuleEnabled(site, "pressSearch") || isModuleEnabled(site, "approfondimenti");

  const [home, chiSono, impegni, contatti, attivita, news, paginaAmici] = await Promise.all([
    pagina("homepage"),
    pagina("chi-sono"),
    pagina("impegni"),
    pagina("contatti"),
    conAttivita ? vociAttivita() : Promise.resolve([] as VoceAttivita[]),
    conNews ? ultimeNews() : Promise.resolve([]),
    pagina("amici"),
  ]);

  const nome = site.name || "Il tuo nome";
  const nomeProprio = nome.split(" ")[0];
  const { ruolo } = mottoERuolo(site);
  const apertura = aperturaDi(home?.content);
  const ritratto = apertura?.immagine || resolveImageUrl(home?.featuredMedia) || primaImmagine(home?.content);
  const intro = paragrafi(home?.content);
  const storia = paragrafi(chiSono?.content);
  const listaRiquadri = riquadri(impegni?.content);
  // Le foto delle sezioni sono quelle delle aperture delle rispettive pagine.
  const fotoChiSono = aperturaDi(chiSono?.content)?.immagine || "";
  const fotoImpegni = aperturaDi(impegni?.content)?.immagine || "";
  const fotoContatti = aperturaDi(contatti?.content)?.immagine || "";

  const schede: SchedaPannello[] = [];
  if (conAttivita) {
    schede.push({
      id: "attivita",
      etichetta: "Attività",
      contenuto: (
        <>
          <p className="eyebrow">Attività</p>
          <h2>In aula e fuori</h2>
          {attivita.length > 0 ? (
            <Filtro nome="attività" tipi={tipiDelleVoci(attivita)} iniziali={QUANTE_VOCI}>
              <ElencoVoci voci={attivita} />
            </Filtro>
          ) : (
            <p className="vuoto">Le attività compariranno qui appena pubblicate.</p>
          )}
          <p className="more">
            Vuoi saperne di più? <a href="#contatto">Contattami</a>
          </p>
        </>
      ),
    });
  }
  // La scheda News compare solo quando c'è almeno una notizia, come la voce del menu.
  if (conNews && news.length > 0) {
    schede.push({
      id: "news",
      etichetta: "News",
      contenuto: (
        <>
          <p className="eyebrow">News</p>
          <h2>Notizie, eventi e il mio commento</h2>
          {news.length > 0 ? (
            <Filtro nome="notizie" tipi={categorieDelleNews(news)} iniziali={QUANTE_VOCI}>
            <div className="pstack">
              {news.map((n) =>
                n.tipo === "articolo" ? (
                  <CartaNews key={`a-${n.news.slug}`} news={n.news} nomeProprio={nomeProprio} />
                ) : (
                  <CartaRassegna key={`r-${n.voce.id}`} voce={n.voce} nomeProprio={nomeProprio} />
                ),
              )}
            </div>
            </Filtro>
          ) : (
            <p className="vuoto">Le notizie compariranno qui appena pubblicate.</p>
          )}
          {news.length >= NEWS_NEL_PANNELLO && (
            <p className="more"><a href="/approfondimenti">Tutte le news</a></p>
          )}
        </>
      ),
    });
  }
  schede.push({
    id: "contatto",
    etichetta: "Contatti",
    classe: "cobalt box",
    contenuto: <BloccoContatti idPrefisso="pannello" foto={fotoContatti} />,
  });

  return (
    <>
      <section className="hero">
        <div className="hero-txt">
          <p className="name">{nome}</p>
          {ruolo && <p className="eyebrow">{ruolo}</p>}
          <h1>{apertura?.titolo || home?.title || "[Titolo di apertura]"}</h1>
          <p className="lead">
            {apertura?.testo
              ? apertura.testo
              : intro.length > 0
              ? intro.join(" ")
              : "[Testo di apertura: si scrive nella pagina «homepage» dell'area admin.]"}
          </p>
          <div className="btns">
            {chiSono && <a className="btn pri" href="#bio">Chi sono</a>}
            {conAttivita && <a className="btn ghost" href="#attivita">Attività</a>}
            {conNews && news.length > 0 && <a className="btn ghost" href="#news">News</a>}
          </div>
        </div>
        <div className="hero-img">
          {ritratto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={ritratto} alt={`Ritratto di ${nome}`} fetchPriority="high" decoding="async" />
          )}
        </div>
      </section>

      {chiSono && (
        <section className="sec soft" id="bio">
          <div className={fotoChiSono ? "wrap con-foto" : "wrap"}>
            <div>
              <p className="eyebrow">Chi sono</p>
              <h2>{chiSono.title}</h2>
              <div className="story">
                {storia.map((p) => <p key={p.slice(0, 40)}>{p}</p>)}
              </div>
              <p className="ask">
                <span>Vuoi darmi una mano?</span>
                <a className="btn solid" href="#contatti">Scrivimi</a>
              </p>
            </div>
            {fotoChiSono && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="foto" src={fotoChiSono} alt={nome} loading="lazy" decoding="async" />
            )}
          </div>
        </section>
      )}

      {impegni && listaRiquadri.length > 0 && (
        <section className="sec navy" id="ragioni">
          <div className="wrap">
            <h2>{impegni.title}</h2>
            <div className={fotoImpegni ? "con-foto foto-prima" : undefined}>
              {fotoImpegni && (
                // eslint-disable-next-line @next/next/no-img-element
                <img className="foto" src={fotoImpegni} alt="" loading="lazy" decoding="async" />
              )}
              <div className="why">
                {listaRiquadri.map((r) => (
                  <div key={r.titolo}>
                    <h3>{r.titolo}</h3>
                    <p>{r.testo}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="sec cobalt" id="contatti">
        <BloccoContatti idPrefisso="home" foto={fotoContatti} />
      </section>

      <Amici titolo={paginaAmici?.title || "Amici"} amici={amiciDi(paginaAmici?.content)} />

      <Pannello schede={schede} />
    </>
  );
}
