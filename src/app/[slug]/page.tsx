import { api } from "@/lib/api";
import { notFound, permanentRedirect } from "next/navigation";
import { PageRenderer } from "@/components/PageRenderer";
import type { Metadata } from "next";
import { isTemaStorico } from "@/lib/pagine-fisse";
import { PaginaPerSlug } from "@/themes/consigliere/PagineCms";

export const revalidate = 60;

/**
 * Slug della "pagina home" CMS-backed visualizzata su {@code /home}. Per
 * questa pagina nascondiamo l'header (titolo + data + autore) perche':
 *  - Il titolo "HOME" e' ridondante col link nav e con la URL stessa;
 *  - La byline editoriale ("jo.puleo", admin technical) non deve uscire al
 *    pubblico — sarebbe identita' confondente.
 * Tutte le altre pagine CMS mantengono l'header ma SENZA il nome autore
 * per la stessa ragione di sopra (Pages non sono firmate come news articles).
 */
const HOME_PAGE_SLUG = "home";

/**
 * Canonical self-referenziante per ogni pagina CMS. Senza questo, la rotta
 * ereditava il canonical "/" del root layout (vedi app/layout.tsx) e Google
 * marcava ogni /[slug] come "Pagina duplicata senza URL canonico".
 *
 * <p>Caso speciale {@code /home}: e' una pagina CMS placeholder che duplica
 * concettualmente la homepage pubblica "/", quindi consolidiamo il canonical
 * su "/" per evitare che /home competa con la home reale.</p>
 */
export async function generateMetadata({
  params,
}: Readonly<{
  params: Promise<{ slug: string }>;
}>): Promise<Metadata> {
  const { slug } = await params;

  if (slug === HOME_PAGE_SLUG) {
    return { title: "Home", alternates: { canonical: "/" } };
  }

  try {
    const page = await api.pages.bySlug(slug);
    return {
      title: page.title,
      alternates: { canonical: `/${slug}` },
    };
  } catch {
    // Pagina inesistente → la rotta restituira' notFound(); il canonical
    // self-referenziante e' comunque innocuo.
    return { alternates: { canonical: `/${slug}` } };
  }
}

export default async function PageDetailPage({
  params,
}: Readonly<{
  params: Promise<{ slug: string }>;
}>) {
  const { slug } = await params;

  let page;
  try {
    page = await api.pages.bySlug(slug);
  } catch {
    notFound();
  }

  // Fuori dal sito storico le pagine prendono il formato del tema.
  if (!(await isTemaStorico())) {
    // "homepage" e' il contenuto della home: non ha un indirizzo suo.
    if (slug === "homepage") permanentRedirect("/");
    return <PaginaPerSlug slug={slug} titolo={page.title} contenuto={page.content} />;
  }

  const isHome = slug === HOME_PAGE_SLUG;

  return (
    <article>
      {!isHome && (
        <header className="mb-8 max-w-4xl mx-auto">
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
            {page.title}
          </h1>
          <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full" />
          {page.publishedAt && (
            <div className="mt-3 text-sm text-neutral-500">
              {new Date(page.publishedAt).toLocaleDateString("it-IT", {
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
              {/* Nome autore (admin technical) volutamente omesso —
                  le Pages CMS non sono "firmate" come news articles. */}
            </div>
          )}
        </header>
      )}

      {/* Su /home non renderizziamo il content WordPress legacy ("Una fede
          che diventa cultura", chi siamo, video, sostienici, contatti, ecc.):
          la pagina pubblica e' la vera homepage "/". Su /home mostriamo solo
          la citazione GP2 come placeholder editoriale + il link di rientro. */}
      {!isHome && page.content && <PageRenderer content={page.content} />}

      {isHome && <HomeMissionQuote />}

      <div className="mt-10 max-w-4xl mx-auto">
        <a
          href="/"
          className="text-sm text-neutral-500 hover:text-neutral-900"
        >
          &larr; {isHome ? "Vai alla homepage" : "Torna alla home"}
        </a>
      </div>
    </article>
  );
}

/**
 * Citazione di Giovanni Paolo II — discorso ai partecipanti al Convegno
 * Nazionale del MEIC sull'impegno culturale del cristiano (Roma,
 * 16 gennaio 1982). E' la sintesi della mission del Centro Pascal:
 * "una fede che non diventa cultura...". Hard-coded come elemento
 * identitario, non come content gestito dall'editor.
 *
 * <p>Doppio link in footer: il discorso del 16-1-1982 (fonte testuale
 * primaria) e l'Allocutio ad UNESCO del 2-6-1980 (citata internamente da GP2)
 * + il riferimento a Gaudium et Spes 22.</p>
 */
function HomeMissionQuote() {
  return (
    <section
      aria-labelledby="mission-quote-heading"
      className="mt-12 max-w-3xl mx-auto"
    >
      <h2
        id="mission-quote-heading"
        className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-4"
      >
        Dal Magistero
      </h2>
      <blockquote className="border-l-4 border-[#4a90c4] pl-5 sm:pl-6 py-2 italic text-neutral-700 leading-relaxed space-y-4 text-[15px] sm:text-base">
        <p>
          È, anzitutto, una esigenza della cultura. &ldquo;L&apos;uomo&rdquo;,
          infatti, &ldquo;vive di una vita veramente umana grazie alla
          cultura&rdquo; (Giovanni Paolo II,{" "}
          <a
            href="https://www.vatican.va/content/john-paul-ii/it/speeches/1980/june/documents/hf_jp-ii_spe_19800602_unesco.html"
            target="_blank"
            rel="noopener noreferrer"
            className="not-italic text-[#1a3a5c] hover:text-[#4a90c4] underline-offset-2 hover:underline"
          >Allocutio ad UNESCO habita</a>, 6; die 2 iun 1980). Se la cultura è il luogo in cui la persona umana
          si umanizza ed accede sempre più profondamente alla sua umanità, ne
          consegue che la condizione fondamentale di ogni cultura è che in essa
          e mediante essa tutto l&apos;uomo, l&apos;uomo nella misura intera
          della sua verità sia riconosciuto: a fondamento di ogni cultura degna
          di questo nome sta questa affermazione, teorica e pratica, della
          persona umana.
        </p>
        <p>
          Per il credente &ldquo;solamente nel mistero del Verbo incarnato trova
          vera luce il mistero dell&apos;uomo... Cristo, proprio rivelando il
          mistero del Padre e del suo amore, svela anche pienamente
          l&apos;uomo a se stesso&rdquo; (<a
            href="http://www.vatican.va/archive/hist_councils/ii_vatican_council/documents/vat-ii_const_19651207_gaudium-et-spes_it.html"
            target="_blank"
            rel="noopener noreferrer"
            className="not-italic text-[#1a3a5c] hover:text-[#4a90c4] underline-offset-2 hover:underline"
          >Gaudium et Spes</a>, 22). E, pertanto, l&apos;impegno culturale di un credente sarebbe
          sostanzialmente lacunoso se l&apos;umanizzazione dell&apos;uomo, che
          egli promuove mediante la cultura, non fosse consapevolmente
          orientata e diretta verso il suo compimento nella fede.
        </p>
        <p>
          La cultura non è solo opera di singoli: essa è anche ed essenzialmente
          opera comune, frutto della cooperazione di molti. Il cristiano deve
          cooperare con tutti coloro che si impegnano per la cultura. Ma la
          condizione imprescindibile di questa cooperazione è il riconoscimento
          e il rispetto, da parte di tutti, della verità intera dell&apos;uomo
          e della sua dignità. Quando si danno cooperazioni non rispettose di
          questa condizione non è all&apos;uomo che si serve, ma ad ideologie
          distruttive dell&apos;uomo: si tradisce, cioè, l&apos;impegno
          culturale.
        </p>
        <p>
          La fedeltà alla visione cristiana dell&apos;uomo, insegnata dalla
          Chiesa, non isola ma, al contrario, rende effettivamente capaci di
          creare cultura vera: universalmente umana ed umanizzata.
          &ldquo;Cristo, infatti, è morto per tutti e la vocazione ultima
          dell&apos;uomo è effettivamente una sola: quella divina&rdquo;
          (Ivi).
        </p>
        <p>
          La sintesi fra cultura e fede non è solo una esigenza della cultura,
          ma anche della fede. Come ha insegnato il mio predecessore Paolo VI,
          &ldquo;occorre evangelizzare – non in maniera decorativa, a
          somiglianza di vernice superficiale, ma in modo vitale, in profondità
          e fino alle radici – la cultura e le culture dell&apos;uomo...
          partendo sempre dalla persona e tornando sempre ai rapporti delle
          persone tra loro e con Dio&rdquo; (Paolo VI, <a
            href="https://www.vatican.va/content/paul-vi/it/apost_exhortations/documents/hf_p-vi_exh_19751208_evangelii-nuntiandi.html"
            target="_blank"
            rel="noopener noreferrer"
            className="not-italic text-[#1a3a5c] hover:text-[#4a90c4] underline-offset-2 hover:underline"
          >Evangelii Nuntiandi</a>, 20).
        </p>
        <p>
          Se, infatti, è vero che la fede non si identifica con nessuna cultura
          ed è indipendente rispetto a tutte le culture, non è meno vero che,
          proprio per questo, la fede è chiamata ad ispirare, ad impregnare
          ogni cultura. È tutto l&apos;uomo, nella concretezza della sua
          esistenza quotidiana, che è salvato in Cristo ed è, perciò, tutto
          l&apos;uomo che deve realizzarsi in Cristo.{" "}
          <strong className="not-italic text-[#1a3a5c]">
            Una fede che non diventa cultura è una fede non pienamente
            accolta, non interamente pensata, non fedelmente vissuta.
          </strong>
        </p>
      </blockquote>
      <p className="mt-3 text-xs text-neutral-500 text-right">
        —{" "}
        <a
          href="https://www.vatican.va/content/john-paul-ii/it/speeches/1982/january/documents/hf_jp-ii_spe_19820116_impegno-culturale.html"
          target="_blank"
          rel="noopener noreferrer"
          className="text-neutral-600 hover:text-[#1a3a5c] underline-offset-2 hover:underline"
        >
          Giovanni Paolo II, ai partecipanti al Convegno Nazionale del MEIC
          sull&apos;impegno culturale del cristiano (16 gennaio 1982)
        </a>
      </p>
    </section>
  );
}
