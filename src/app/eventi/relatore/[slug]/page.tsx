import { api, type EventoDto, type ApprofondimentoDto } from "@/lib/api";
import { notFound } from "next/navigation";
import { resolveImageUrl } from "@/lib/media-url";
import JsonLd from "@/components/JsonLd";
import { buildPersonProfile, buildBreadcrumbList } from "@/lib/structured-data";
import { categoryColor } from "@/lib/category-colors";
import type { Metadata } from "next";
import Image from "next/image";

export const revalidate = 60;

/**
 * SEO / GEO metadata dinamici per la pagina hub del relatore.
 *   - title: "{nome} — Relatore al Centro Culturale Blaise Pascal, Reggio Emilia"
 *     → query come "{nome} relatore reggio emilia" matchano il title
 *   - description: bio del relatore (fallback al titolo + sito)
 *   - canonical: URL assoluto
 *   - openGraph type=profile (specifico schema OG per pagine persona)
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let relatore;
  try {
    relatore = await api.relatori.bySlug(slug);
  } catch {
    return { title: "Relatore non trovato" };
  }
  const desc = (relatore.bio?.replace(/\s+/g, " ").trim() ||
    `Eventi e interventi di ${relatore.nome} al Centro Culturale Blaise Pascal di Reggio Emilia.`).slice(0, 200);
  return {
    title: `${relatore.nome} — Relatore CC Blaise Pascal Reggio Emilia`,
    description: desc,
    alternates: { canonical: `/eventi/relatore/${slug}` },
    openGraph: {
      title: `${relatore.nome} — Relatore al Centro Culturale Blaise Pascal`,
      description: desc,
      type: "profile",
      url: `/eventi/relatore/${slug}`,
      ...(relatore.avatar ? { images: [resolveImageUrl(relatore.avatar) || ""] } : {}),
    },
    twitter: {
      card: "summary",
      title: `${relatore.nome} — CC Pascal`,
      description: desc,
    },
  };
}

export default async function RelatorePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Number(sp.page || "0");

  let relatore;
  try {
    relatore = await api.relatori.bySlug(slug);
  } catch {
    notFound();
  }

  let eventi: EventoDto[] = [];
  let totalPages = 0;
  try {
    const res = await api.eventi.byRelatore(slug, { page, size: 12 });
    eventi = res.items;
    totalPages = res.totalPages;
  } catch {
    // keep empty
  }

  const avatarUrl = resolveImageUrl(relatore.avatar);

  // SEO-FIX (boost ranking per "[Nome Relatore] Reggio Emilia"):
  //   GSC mostra che gli utenti cercano i nomi dei relatori (es. "saverio
  //   migliari", "federico pichetto", "davide prosperi"). Per dominare
  //   queste query serve content density alto sulla pagina relatore.
  //
  //   Strategia: fetch fino a 50 approfondimenti recenti, filter quelli
  //   che menzionano il nome del relatore in titolo o textExtract. Servono
  //   come (a) backlink interni alla pagina relatore, (b) testo aggiuntivo
  //   crawlable, (c) segnale topical authority.
  //
  //   Anche derivare gli "argomenti trattati" dalle categorie degli eventi:
  //   se il relatore ha tenuto 5 incontri di "educazione e giovani" e 2 di
  //   "vita della chiesa", quelli sono i topic per cui Google deve associarlo.
  // BUG-FIX autore-mascetti: prima fetch DIRETTA all'endpoint autore (se
  // il relatore e' anche autore di approfondimenti, lo slug coincide perche'
  // toSlug e' deterministico). Questo restituisce TUTTI gli articoli scritti
  // da lui, non solo i 50 piu' recenti filtrati client-side. Combiniamo poi
  // col filtro per nome sui 50 piu' recenti (cattura articoli che lo CITANO
  // ma non sono firmati da lui).
  let approfondimentiCorrelati: ApprofondimentoDto[] = [];
  try {
    const authoredById = new Map<string | number, ApprofondimentoDto>();
    // 1) Articoli firmati dal relatore (slug match diretto, no cap).
    try {
      const authored = await api.autori.articoli(slug);
      for (const a of authored || []) authoredById.set(a.id, a);
    } catch {
      // L'autore non esiste come slug → degrade graceful al filtro per nome.
    }
    // 2) Articoli che lo MENZIONANO (titolo/extract/autori) ma non firmati.
    //    size:100 = compromesso fra costo e coverage (era 50, alzato per
    //    catturare anche citazioni vecchie).
    const allRes = await api.approfondimenti.list({ size: 100 });
    const nameNormalized = relatore.nome.toLowerCase();
    for (const a of allRes.items || []) {
      if (authoredById.has(a.id)) continue;
      const haystack = (
        (a.titolo || "") +
        " " +
        (a.textExtract || "") +
        " " +
        (a.autori?.join(" ") || "")
      ).toLowerCase();
      if (haystack.includes(nameNormalized)) {
        authoredById.set(a.id, a);
      }
    }
    // Ordina DESC per data (recenti first) e prendi i primi 5.
    approfondimentiCorrelati = Array.from(authoredById.values())
      .sort((x, y) => {
        const dx = x.data ? new Date(x.data).getTime() : 0;
        const dy = y.data ? new Date(y.data).getTime() : 0;
        return dy - dx;
      })
      .slice(0, 5);
  } catch {
    approfondimentiCorrelati = [];
  }

  // SEO-FIX: gli EVENTI non hanno categories nel DB (a differenza degli
  // approfondimenti). I "topics" del relatore vengono estratti via chain AI
  // dal backend — vedi backend RelatoreTopicsService + endpoint
  // /api/relatori/{slug}/topics. Il backend cacha 6h, quindi qui pago la
  // latency AI solo alla prima richiesta nella finestra.
  //
  // Shape: array di stringhe lowercase (es. "educazione dei giovani",
  // "vita della chiesa"). NON sono slug delle category degli approfondimenti
  // — sono topic AI-generati specifici per il relatore, quindi non hanno
  // colore brand ne' link a /approfondimenti?category=. Per il rendering li
  // mostro come pill neutre + uso nel testo dell'intro.
  let argomenti: string[] = [];
  try {
    const res = await api.relatori.topics(slug);
    argomenti = res.topics || [];
  } catch {
    argomenti = [];
  }

  // Date estreme degli interventi del relatore — usate nell'intro
  // paragraph SEO. Le date sono ordinate DESC dal backend (eventi recenti
  // first), quindi first=most recent, last=oldest.
  const primoEvento = eventi.length > 0 ? new Date(eventi[eventi.length - 1].data) : null;
  const ultimoEvento = eventi.length > 0 ? new Date(eventi[0].data) : null;

  // SEO / GEO — Person + ProfilePage JSON-LD + breadcrumb.
  //   Costruisce la knowledge entity del relatore per Google + LLM:
  //   chi e' (Person), quale documento lo descrive (ProfilePage), dove
  //   opera (workLocation = Reggio Emilia → boost local SEO), e
  //   l'affiliazione formale al Centro Culturale (link by @id).
  const personLd = buildPersonProfile({
    slug,
    name: relatore.nome,
    bio: relatore.bio,
    imageUrl: avatarUrl,
    eventCount: eventi.length,
    // Boost SEO: knowsAbout (campo schema.org/Person) trasferisce a Google
    // e LLM la lista di topic su cui il relatore e' competente. I topic
    // arrivano AI-estratti dal backend (vedi sopra), gia' in formato
    // lowercase italiano adatto a schema.org.
    knowsAbout: argomenti,
  });
  const breadcrumbLd = buildBreadcrumbList([
    { name: "Home", url: "/" },
    { name: "Eventi", url: "/eventi" },
    { name: relatore.nome, url: `/eventi/relatore/${slug}` },
  ]);

  return (
    <div>
      <JsonLd data={personLd} id="ld-person" />
      <JsonLd data={breadcrumbLd} id="ld-person-breadcrumb" />

      {/* Header relatore: avatar + nome + meta */}
      <header className="flex flex-col sm:flex-row gap-6 items-start mb-8">
        {avatarUrl && (
          // Avatar relatore: LCP candidate sulla pagina /eventi/relatore/[slug],
          // priority=true. Dim massime 160x160 (sm:w-40), object-cover su square.
          <Image
            src={avatarUrl}
            alt={relatore.nome}
            width={160}
            height={160}
            priority
            sizes="(min-width: 640px) 160px, 128px"
            className="w-32 h-32 sm:w-40 sm:h-40 rounded-full object-cover ring-4 ring-[#1a3a5c]/10 flex-shrink-0"
          />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-[#4a90c4] uppercase tracking-[0.15em] mb-1">
            Relatore al Centro Culturale Blaise Pascal · Reggio Emilia
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#1a3a5c] mb-2">
            {relatore.nome}
          </h1>
          <p className="text-neutral-500 text-sm">
            {eventi.length > 0
              ? `${eventi.length} event${eventi.length === 1 ? "o" : "i"} con questo relatore`
              : "Nessun evento trovato per questo relatore"}
          </p>
        </div>
      </header>

      {relatore.bio && (
        <div className="mb-8 text-neutral-700 bg-neutral-50 p-5 rounded-lg leading-relaxed">
          {relatore.bio}
        </div>
      )}

      {/* ───── INTRO PARAGRAPH SEO ─────
          Frase descrittiva che ripete nome + "Reggio Emilia" + Centro Pascal,
          piu' menzione delle date/argomenti se disponibili. Target query GSC:
          "[Nome Relatore] Reggio Emilia", "[Nome Relatore] conferenza", ecc.
          SSR — visibile nel primo HTML quindi crawlable subito.

          Razionale tipografico: prose con leading-relaxed sotto la bio.
          Italian-friendly (apostrofi corretti) + frasi naturali, non keyword
          stuffing. */}
      {eventi.length > 0 && (
        <div className="mb-8 prose prose-neutral max-w-none text-neutral-700 leading-relaxed">
          <p>
            <strong>{relatore.nome}</strong> ha partecipato come ospite a iniziative del{" "}
            <a href="/" className="text-[#1a3a5c] hover:underline">
              Centro Culturale Blaise Pascal
            </a>{" "}
            di <strong>Reggio Emilia</strong>. In questa pagina trovi tutti gli{" "}
            <strong>
              incontri, le conferenze e gli eventi
            </strong>{" "}
            a cui {relatore.nome} ha partecipato come ospite o
            moderatore nell'ambito di iniziative del Centro Pascal a Reggio Emilia
            {(() => {
              // BUG-FIX incongruenza temporale: confrontiamo (mese, anno) e
              // non i timestamp ms — due eventi diversi nello STESSO mese
              // producevano "da aprile 2025 a aprile 2025". Quando il range
              // collassa a un singolo mese rendiamo "nel mese di aprile 2025".
              if (!ultimoEvento) return null;
              const sameMonth =
                !!primoEvento &&
                primoEvento.getFullYear() === ultimoEvento.getFullYear() &&
                primoEvento.getMonth() === ultimoEvento.getMonth();
              if (primoEvento && !sameMonth) {
                return (
                  <>
                    {" "}
                    — da {" "}
                    <time dateTime={primoEvento.toISOString()}>
                      {primoEvento.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}
                    </time>{" "}
                    a {" "}
                    <time dateTime={ultimoEvento.toISOString()}>
                      {ultimoEvento.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}
                    </time>
                  </>
                );
              }
              return (
                <>
                  {" "}
                  — nel mese di {" "}
                  <time dateTime={ultimoEvento.toISOString()}>
                    {ultimoEvento.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}
                  </time>
                </>
              );
            })()}
            .
          </p>
          {argomenti.length > 0 && (
            <p>
              Gli interventi di {relatore.nome} al Centro Culturale Blaise Pascal di
              Reggio Emilia hanno toccato i temi{" "}
              {argomenti.map((topic, i) => (
                <span key={topic}>
                  <strong className="text-[#1a3a5c]">{topic}</strong>
                  {i < argomenti.length - 2 ? ", " : i === argomenti.length - 2 ? " e " : ""}
                </span>
              ))}
              .
            </p>
          )}
        </div>
      )}

      {/* ───── ARGOMENTI TRATTATI (badge AI-generated) ─────
          NB: i topics arrivano AI-estratti dal backend, sono stringhe
          libere lowercase (es. "educazione dei giovani"). NON corrispondono
          a slug delle category degli approfondimenti, quindi niente link
          (clicking porterebbe a /approfondimenti?category=educazione%20dei%20giovani
          che non matcha nessuna category nel DB). Pill neutre brand-coerenti
          color = blu pascal su sfondo soft. */}
      {argomenti.length > 0 && (
        <section aria-labelledby="argomenti-heading" className="mb-10">
          <h2
            id="argomenti-heading"
            className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-3"
          >
            Argomenti trattati da {relatore.nome}
          </h2>
          <div className="flex flex-wrap gap-2">
            {argomenti.map((topic) => (
              <span
                key={topic}
                className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#1a3a5c]/8 text-[#1a3a5c] border border-[#1a3a5c]/15"
              >
                {topic}
              </span>
            ))}
          </div>
        </section>
      )}

      {eventi.length > 0 && (
        <>
          {/* A11y: text-neutral-400 → text-neutral-500 per WCAG AA su bg-white */}
          <h2 className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-4">
            Eventi
          </h2>
          <div className="space-y-6">
            {eventi.map((e) => (
              <article key={e.id} className="border-b border-neutral-100 pb-5">
                <a href={`/eventi/${e.slug}`} className="group">
                  <h3 className="text-lg font-semibold text-[#1a3a5c] group-hover:underline">
                    {e.titolo}
                  </h3>
                </a>
                <div className="mt-1 text-sm text-neutral-500">
                  {new Date(e.data).toLocaleDateString("it-IT", {
                    weekday: "long",
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}{" "}
                  — {e.luogo}
                </div>
                {e.descrizione && (
                  <p className="mt-2 text-neutral-700 text-sm line-clamp-2">
                    {e.descrizione}
                  </p>
                )}
              </article>
            ))}
          </div>
        </>
      )}

      {totalPages > 1 && (
        <div className="mt-8 flex gap-2">
          {Array.from({ length: totalPages }, (_, i) => (
            <a
              key={i}
              href={`/eventi/relatore/${slug}?page=${i}`}
              className={`px-3 py-1 rounded border text-sm ${
                i === page
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "border-neutral-300 hover:border-neutral-500"
              }`}
            >
              {i + 1}
            </a>
          ))}
        </div>
      )}

      {/* ───── APPROFONDIMENTI CHE CITANO IL RELATORE ─────
          Match testuale (titolo + textExtract + autori) sui primi 50 articoli
          recenti. Non e' perfetto (manca match in body) ma e' SSR e zero
          backend changes. Aggiunge:
          - testo crawlable nella pagina relatore (~200 parole)
          - internal linking tra pagine approfondimenti e relatore
          - signal topical authority a Google ("questa persona e' citata
            ricorrentemente in articoli su X temi") */}
      {approfondimentiCorrelati.length > 0 && (
        <section
          className="mt-12 pt-10 border-t border-neutral-200"
          aria-labelledby="correlati-relatore-heading"
        >
          <h2
            id="correlati-relatore-heading"
            className="text-lg sm:text-xl font-bold text-[#1a3a5c] mb-6"
          >
            Approfondimenti che citano {relatore.nome}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {approfondimentiCorrelati.map((rel) => {
              const excerpt = (rel.textExtract || "")
                .trim()
                .replace(/\s+/g, " ")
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
                    <p className="text-xs text-neutral-500 mt-1">
                      {relDate}
                      {rel.fonte ? ` · ${rel.fonte}` : ""}
                    </p>
                  )}
                  {excerpt && (
                    <p className="text-sm text-neutral-700 mt-2 line-clamp-3 leading-relaxed">
                      {excerpt}
                      {excerpt.length >= 180 ? "…" : ""}
                    </p>
                  )}
                </a>
              );
            })}
          </div>
        </section>
      )}

      <div className="mt-10">
        <a href="/eventi" className="text-sm text-neutral-500 hover:text-neutral-900">
          &larr; Torna agli eventi
        </a>
      </div>
    </div>
  );
}
