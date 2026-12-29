import { api, type ApprofondimentoDto } from "@/lib/api";
import { isTemaStorico } from "@/lib/pagine-fisse";
import { getSiteProfile } from "@/lib/site";
import { DettaglioNews } from "@/themes/consigliere/Pagine";
import { makeImagesResponsive } from "@/lib/sanitize-html";
import { PageRenderer } from "@/components/PageRenderer";
import { isBlockContent } from "@/components/admin/builder/types";
import { notFound } from "next/navigation";
import { resolveMediaUrl, isMediaPlaceholderUrl } from "@/lib/media-url";
import { categoryColor } from "@/lib/category-colors";
import JsonLd from "@/components/JsonLd";
import { buildArticle, buildBreadcrumbList } from "@/lib/structured-data";
import { slugifyAutore } from "@/lib/autori";
import Image from "next/image";

export const revalidate = 60;

/** Fetch della lista autori pubblici (V32: filtra hub_enabled=false). Ritorna
 *  un Set di slug da usare per il match O(1) sul lookup di hub-attivo. Estratta
 *  da {@link ApprofondimentoDetailPage} per ridurre cognitive complexity. */
async function fetchPublicAutoriSlugs(): Promise<Set<string>> {
  try {
    const list = await api.autori.list();
    return new Set(list.map((a) => a.slug));
  } catch {
    // Degrade graceful: se la lista non e' raggiungibile, ritorniamo Set vuoto.
    // Il caller (isAutoreHubActive) tratta size===0 come "tutti attivi" —
    // meglio link a 404 che nome senza link.
    return new Set();
  }
}

/** Prefetch dei topics AI per ciascun autore citato nell'articolo. Skip autori
 *  con hub disabilitato (no AI call sprecata). Ritorna Map slug → topics (vuoto
 *  per autori falliti/disabilitati). Estratta da {@link ApprofondimentoDetailPage}
 *  per ridurre cognitive complexity (sonar:S3776). */
async function fetchAuthorTopicsForArticle(
  autori: string[] | undefined | null,
  isAutoreHubActive: (nome: string) => boolean,
): Promise<Record<string, string[]>> {
  const out: Record<string, string[]> = {};
  if (!autori || autori.length === 0) return out;
  const results = await Promise.allSettled(
    autori.map(async (nome) => {
      const slug = slugifyAutore(nome);
      if (!isAutoreHubActive(nome)) return { slug, topics: [] as string[] };
      try {
        const r = await api.autori.topics(slug);
        return { slug, topics: r.topics || [] };
      } catch {
        return { slug, topics: [] as string[] };
      }
    }),
  );
  for (const r of results) {
    if (r.status === "fulfilled") out[r.value.slug] = r.value.topics;
  }
  return out;
}

/**
 * SEO / GEO metadata dinamici per l'approfondimento.
 *   - title: titolo articolo (root layout fa "%s — CC Blaise Pascal")
 *   - description: textExtract (first ~500 char scraped) o titolo come fallback
 *   - canonical: URL assoluto della pagina interna
 *   - openGraph type=article + publishedTime + authors[] (signal trust E-E-A-T)
 *   - OG image automatica via opengraph-image.tsx co-located
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<import("next").Metadata> {
  const { slug } = await params;
  let item;
  try {
    item = await api.approfondimenti.bySlug(slug);
  } catch {
    return { title: "Approfondimento non trovato" };
  }
  // Description: usa textExtract (~500 char raw dal sito originale,
  // ottimo come meta description perche' e' prosa naturale) o fallback titolo.
  let desc = (item.textExtract?.trim().replaceAll(/\s+/g, " ") || item.titolo).slice(0, 200);
  // Sugli altri siti il testo della news è il commento di chi la pubblica: è quello che deve
  // comparire nell'anteprima quando la pagina viene condivisa (Facebook, WhatsApp, ...).
  if (!(await isTemaStorico())) {
    const commento = (item.contenuto ?? "").replaceAll(/<[^>]+>/g, " ").replaceAll(/&nbsp;/g, " ").replaceAll(/\s+/g, " ").trim();
    if (commento) {
      const nome = ((await getSiteProfile()).name || "").split(" ")[0];
      const testo = `${nome ? `Il commento di ${nome}` : "Il commento"}: ${commento}`;
      desc = testo.length > 280 ? `${testo.slice(0, 279).replace(/\s+\S*$/, "")}…` : testo;
    }
  }
  // Estratta da nested ternary (sonar:S3358): preferiamo authors espliciti dal
  // campo {@code autori}; in mancanza usiamo {@code fonte} come single-author.
  let metadataAuthors: Array<{ name: string }> | undefined;
  if (item.autori && item.autori.length > 0) {
    metadataAuthors = item.autori.map((name) => ({ name }));
  } else if (item.fonte) {
    metadataAuthors = [{ name: item.fonte }];
  }
  return {
    title: item.titolo,
    description: desc,
    alternates: {
      canonical: `/approfondimenti/${item.slug}`,
      // Versione markdown per crawler LLM (vedi commento speculare
      // in /eventi/[slug]/page.tsx).
      types: { "text/markdown": `/api/llm/approfondimenti/${item.slug}` },
    },
    authors: metadataAuthors,
    openGraph: {
      title: item.titolo,
      description: desc,
      type: "article",
      url: `/approfondimenti/${item.slug}`,
      ...(item.data ? { publishedTime: item.data } : {}),
      ...(item.autori && item.autori.length > 0 ? { authors: item.autori } : {}),
      ...(item.categories && item.categories.length > 0
        ? { section: item.categories[0].name, tags: item.categories.map((c) => c.name) }
        : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: item.titolo,
      description: desc,
    },
  };
}


export default async function ApprofondimentoDetailPage({
  params,
}: Readonly<{
  params: Promise<{ slug: string }>;
}>) {
  const { slug } = await params;

  let item;
  try {
    item = await api.approfondimenti.bySlug(slug);
  } catch {
    notFound();
  }

  if (!(await isTemaStorico())) {
    return <DettaglioNews site={await getSiteProfile()} news={item} />;
  }

  // V32: lista autori pubblici (esclude hub_enabled=false). Estratta per
  // tenere bassa la complessita' ciclomatica di questa pagina (sonar:S3776).
  const publicAutoriSlugs = await fetchPublicAutoriSlugs();
  const isAutoreHubActive = (nome: string) =>
    publicAutoriSlugs.size === 0 || publicAutoriSlugs.has(slugifyAutore(nome));

  // SEO E-E-A-T (byline footer): per ogni autore con hub attivo, prefetch
  // i topics AI estratti dal backend (cache 6h server-side, costo ~0 dopo
  // primo hit). Servono per renderizzare le chips dei temi dell'autore in
  // fondo all'articolo — segnale topical authority + bridge interno alla
  // hub page. Per autori con hubEnabled=false skip fetch.
  const authorTopicsMap = await fetchAuthorTopicsForArticle(item.autori, isAutoreHubActive);

  // heroImage e' il campo derivato dal backend che risolve gia' la preferenza
  // editoriale (AUTO=immagine??screenshot, USE_SCREENSHOT, HIDE). L'ordine
  // fallback (heroImage ?? immagine ?? screenshot) copre anche i DTO legacy.
  const immagineUrl = resolveMediaUrl(item.heroImage ?? item.immagine ?? item.screenshot);
  const pdfUrl = resolveMediaUrl(item.pdfAllegato);

  // Visualizzazione immagine in dettaglio: di default NASCOSTA — l'editor
  // deve scegliere esplicitamente di mostrarla (FULL o CENTERED) dal pannello
  // Media Allegati. In attesa del campo backend, `detailImageMode` può essere
  // undefined → comportamento = HIDDEN.
  const detailImageMode = item.detailImageMode ?? "HIDDEN";
  const showImage = !!immagineUrl && detailImageMode !== "HIDDEN";
  const centerImage = detailImageMode === "CENTERED";

  // SEO / GEO — schema.org/Article + BreadcrumbList JSON-LD.
  //   Da' a Google il rich article carousel e agli LLM (ChatGPT Search,
  //   Perplexity, Claude, Gemini) i fatti strutturati per citare
  //   l'articolo come fonte affidabile nelle loro risposte.
  //   {@code autori} e' un array nel DTO → join in stringa CSV per
  //   il helper {@link buildArticle} (split-friendly).
  //   {@code isBasedOn = urlEsterna}: segnala agli LLM che il nostro
  //   contenuto e' una sintesi/citazione della fonte originale —
  //   importante per trust e attribuzione.
  const articleLd = buildArticle({
    slug: item.slug,
    titolo: item.titolo,
    descrizione: item.textExtract ?? undefined,
    contenuto: item.contenuto,
    data: item.data,
    autori: item.autori?.join(", ") ?? null,
    fonte: item.fonte,
    imageUrl: immagineUrl,
    categorySlugs: item.categories?.map((c) => c.slug) ?? [],
    urlEsterna: item.urlEsterna,
  });
  const breadcrumbLd = buildBreadcrumbList([
    { name: "Home", url: "/" },
    { name: "Approfondimenti", url: "/approfondimenti" },
    { name: item.titolo, url: `/approfondimenti/${item.slug}` },
  ]);

  // SEO-FIX (Semrush "Low word count" sulle 98 pagine approfondimenti):
  //   gli approfondimenti sono per natura sintesi brevi (cit. stampa, commenti)
  //   con word count fisiologicamente sotto la soglia 300. Mostriamo 4 articoli
  //   correlati della stessa categoria sotto al contenuto principale:
  //   - SSR (server-side fetch) cosi' i bot li vedono nel primo HTML
  //   - aggiunge ~150-250 parole crawlable per pagina (titoli + excerpt)
  //   - migliora internal linking (Google ama link contestuali tra articoli)
  //   - UX bonus: reduce bounce rate, aumenta page views per session
  //
  //   Strategia fallback: se l'articolo ha categorie, prendiamo da li' (rilevanza
  //   massima). Se non ha categorie o la chiamata fallisce, prendiamo gli ultimi
  //   dalla lista generale. Escludiamo SEMPRE l'articolo corrente per slug.
  const primaryCategory = item.categories?.[0]?.slug;
  let correlati: ApprofondimentoDto[] = [];
  try {
    const res = primaryCategory
      ? await api.approfondimenti.list({ size: 5, category: primaryCategory })
      : await api.approfondimenti.list({ size: 5 });
    correlati = (res.items || []).filter((a) => a.slug !== item.slug).slice(0, 4);
  } catch {
    correlati = [];
  }

  return (
    <article className="max-w-3xl mx-auto">
      <JsonLd data={articleLd} id="ld-article" />
      <JsonLd data={breadcrumbLd} id="ld-article-breadcrumb" />
      <header className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <a
            href="/approfondimenti"
            className="text-sm text-[#4a90c4] hover:text-[#1a3a5c] transition-colors"
          >
            &larr; Approfondimenti
          </a>
        </div>

        {item.categories && item.categories.length > 0 && (
          <div className="flex gap-2 flex-wrap mb-4">
            {item.categories.map((c) => (
              <a
                key={c.id}
                href={`/approfondimenti?category=${c.slug}`}
                className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full transition-opacity hover:opacity-80 ${categoryColor(c.slug)}`}
              >
                {c.name}
              </a>
            ))}
          </div>
        )}

        <h1 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] leading-tight">
          {item.titolo}
        </h1>

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500">
          <span>
            {new Date(item.data).toLocaleDateString("it-IT", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </span>
          {item.fonte && <span>Fonte: {item.fonte}</span>}
        </div>
        {item.autori && item.autori.length > 0 && (
          // SEO-FIX: ogni autore e' un link alla sua pagina hub
          // /approfondimenti/autore/{slug}. Lo slug e' derivato lato client
          // con la STESSA funzione slugify usata dal backend (vedi lib/autori.ts)
          // per garantire round-trip. Pagina sobria perche' gli autori sono
          // esterni (giornalisti di Tempi/Avvenire/Foglio/ecc.) — vedi
          // /approfondimenti/autore/[slug]/page.tsx.
          //
          // V32: se la redazione ha spento la pagina dell'autore (hub_enabled=false)
          // — caso tipico per "A.B.", "redazione", iniziali — rendiamo SOLO il
          // nome. Il filtro si basa su {@code publicAutoriSlugs} prefetchato sopra.
          <div className="mt-1.5 text-sm text-neutral-600 font-medium">
            di{" "}
            {item.autori.map((nome, i) => {
              const sep = i < item.autori.length - 1 ? ", " : "";
              if (!isAutoreHubActive(nome)) {
                return (
                  <span key={nome}>
                    <span className="text-neutral-700">{nome}</span>{sep}
                  </span>
                );
              }
              return (
                <span key={nome}>
                  <a
                    href={`/approfondimenti/autore/${slugifyAutore(nome)}`}
                    className="text-[#1a3a5c] hover:text-[#4a90c4] underline-offset-2 hover:underline transition-colors"
                  >
                    {nome}
                  </a>
                  {sep}
                </span>
              );
            })}
          </div>
        )}
        <div className="mt-4 h-px bg-neutral-200" />
      </header>

      {/* Immagine — mostrata solo se l'editor ha scelto FULL o CENTERED.
          Default: nascosta. LCP candidate quando visibile → priority.
          Sizes 720px desktop (article max-w-3xl ≈ 768px), 100vw mobile. */}
      {showImage && (
        <div className={`mb-8 ${centerImage ? "max-w-xl mx-auto" : ""}`}>
          <Image
            src={immagineUrl}
            alt={item.titolo}
            width={1200}
            height={800}
            priority
            sizes={centerImage ? "(min-width: 640px) 576px, 100vw" : "(min-width: 768px) 720px, 100vw"}
            className="w-full h-auto rounded-lg shadow-sm"
          />
        </div>
      )}

      {item.contenuto && (
        isBlockContent(item.contenuto) ? (
          // Contenuto a blocchi (page-builder): consente di inserire widget
          // come EventoPromo dentro l'approfondimento.
          <PageRenderer content={item.contenuto} />
        ) : (
          // Le citazioni verbatim dalla fonte sono marcate dal backend come
          // <em>«...»</em> (step C6, CitationMatcher). Qui le distinguiamo dal
          // resto del testo con un leggero sfondo e colore: manteniamo l'italico
          // per coerenza semantica con <em>, ma aggiungiamo un highlight
          // discreto per segnalare al lettore che e' una citazione letterale.
          <div
            className="prose prose-neutral max-w-none [&_em]:bg-[#4a90c4]/10 [&_em]:text-[#1a3a5c] [&_em]:px-1 [&_em]:rounded-sm [&_em]:decoration-transparent"
            dangerouslySetInnerHTML={{ __html: makeImagesResponsive(item.contenuto) }}
          />
        )
      )}

      <div className="mt-10 flex flex-wrap gap-3">
        {item.urlEsterna && !isMediaPlaceholderUrl(item.urlEsterna) && (
          <a
            href={item.urlEsterna}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm border border-neutral-200 px-4 py-2.5 rounded-lg hover:bg-neutral-50 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            Leggi l&apos;articolo originale
          </a>
        )}
        {pdfUrl && (
          <a
            href={pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm border border-neutral-200 px-4 py-2.5 rounded-lg hover:bg-neutral-50 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            Scarica PDF
          </a>
        )}
      </div>

      {/* ───── BYLINE FOOTER (SEO E-E-A-T) ─────
          Card minima in fondo all'articolo: "Articolo di {Nome} → vedi tutti
          gli articoli" + chips dei topics AI dell'autore. Niente bio (no
          rischio AI hallucination su persone reali, no manutenzione
          gazetteer). Il link alla hub /approfondimenti/autore/{slug} +
          schema.org/Article.author (gia' emesso dal buildArticle) sono il
          vero signal E-E-A-T che Google guarda. Skip render per autori con
          hubEnabled=false (anonimi tipo "A.B."). */}
      {item.autori && item.autori.length > 0 && (
        <section
          className="mt-12 pt-8 border-t border-neutral-200"
          aria-labelledby="byline-heading"
        >
          <h2
            id="byline-heading"
            className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-4"
          >
            Articolo di
          </h2>
          <div className="space-y-4">
            {item.autori.map((nome) => {
              const slug = slugifyAutore(nome);
              const hubOn = isAutoreHubActive(nome);
              const topics = authorTopicsMap[slug] || [];
              return (
                <div key={nome} className="text-sm">
                  {hubOn ? (
                    <a
                      href={`/approfondimenti/autore/${slug}`}
                      className="font-semibold text-[#1a3a5c] hover:text-[#4a90c4] underline-offset-2 hover:underline transition-colors"
                    >
                      {nome}{" "}
                      <span className="text-xs font-normal text-neutral-500">
                        → vedi tutti gli articoli
                      </span>
                    </a>
                  ) : (
                    <span className="font-semibold text-neutral-700">{nome}</span>
                  )}
                  {topics.length > 0 && (
                    <div className="mt-2 flex gap-1.5 flex-wrap">
                      {topics.slice(0, 5).map((t) => (
                        <span
                          key={t}
                          className="text-[11px] bg-neutral-100 text-neutral-700 px-2 py-0.5 rounded-full"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ───── APPROFONDIMENTI CORRELATI ─────
          SEO: SSR — i bot vedono titoli + excerpt nel primo HTML.
          Aggiunge ~150-250 parole crawlable per pagina + internal linking.
          Eye-test: 2-col grid su sm+ (occupa la stessa larghezza article max-w-3xl),
          mobile single column. */}
      {correlati.length > 0 && (
        <aside className="mt-16 pt-10 border-t border-neutral-200" aria-labelledby="correlati-heading">
          <h2 id="correlati-heading" className="text-lg sm:text-xl font-bold text-[#1a3a5c] mb-6">
            {primaryCategory
              ? `Altri approfondimenti su ${item.categories?.[0]?.name ?? "questa categoria"}`
              : "Altri approfondimenti dal Centro Pascal"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {correlati.map((rel) => {
              const excerpt = (rel.textExtract || "")
                .trim()
                .replaceAll(/\s+/g, " ")
                .slice(0, 180);
              const relDate = rel.data
                ? new Date(rel.data).toLocaleDateString("it-IT", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : null;
              return (
                <a
                  key={rel.slug}
                  href={`/approfondimenti/${rel.slug}`}
                  className="block group border border-neutral-200 rounded-lg p-4 hover:border-[#4a90c4] hover:shadow-sm transition-all"
                >
                  {rel.categories && rel.categories.length > 0 && (
                    <span
                      className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded mb-2 ${categoryColor(rel.categories[0].slug)}`}
                    >
                      {rel.categories[0].name}
                    </span>
                  )}
                  <h3 className="font-bold text-[#1a3a5c] text-base leading-snug group-hover:text-[#4a90c4] transition-colors line-clamp-2">
                    {rel.titolo}
                  </h3>
                  {relDate && (
                    <p className="text-xs text-neutral-500 mt-1">{relDate}{rel.fonte ? ` · ${rel.fonte}` : ""}</p>
                  )}
                  {excerpt && (
                    <p className="text-sm text-neutral-700 mt-2 line-clamp-3 leading-relaxed">
                      {excerpt}{excerpt.length >= 180 ? "…" : ""}
                    </p>
                  )}
                </a>
              );
            })}
          </div>
          <div className="mt-6 text-center">
            <a
              href={primaryCategory ? `/approfondimenti?category=${primaryCategory}` : "/approfondimenti"}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#4a90c4] hover:text-[#1a3a5c] transition-colors"
            >
              Vedi tutti gli approfondimenti{" "}<span aria-hidden>&rarr;</span>
            </a>
          </div>
        </aside>
      )}
    </article>
  );
}
