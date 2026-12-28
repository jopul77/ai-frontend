import { api, type ApprofondimentoDto, type CategoryDto } from "@/lib/api";
import { isTemaStorico } from "@/lib/pagine-fisse";
import { getSiteProfile } from "@/lib/site";
import { ElencoNews } from "@/themes/consigliere/Pagine";
import { categoryColor, categoryPillColor } from "@/lib/category-colors";
import type { Metadata } from "next";

export const revalidate = 60;

/**
 * SEO-FIX (GSC "Pagina duplicata senza URL canonico"):
 *   /approfondimenti accetta ?category=SLUG e ?page=N. Senza canonical
 *   esplicito Google indicizza ogni combinazione come pagine separate
 *   e le flagga duplicate (vedi /approfondimenti?category=vita-della-chiesa
 *   nei 60 URL "scansionata, non indicizzata" di GSC).
 *
 *   Strategia: per ogni filtro categoria emettiamo un canonical specifico
 *   alla forma {@code /approfondimenti?category=SLUG} (cosi' Google capisce
 *   che quella e' la pagina rappresentante del cluster di una categoria —
 *   contenuto DIVERSO dalla lista principale). Per la paginazione,
 *   canonical SEMPRE alla pagina root del filtro (le pagine 2,3,4 sono
 *   solo paginazione, non contenuto unico).
 */
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string }>;
}): Promise<Metadata> {
  const params = await searchParams;
  const cat = params.category;
  const canonicalPath = cat ? `/approfondimenti?category=${encodeURIComponent(cat)}` : "/approfondimenti";
  // Title leggermente diverso per categoria (segnala a Google contenuto distinto).
  const title = cat
    ? `Approfondimenti — ${cat.replace(/-/g, " ")}`
    : "Approfondimenti culturali";
  if (!(await isTemaStorico())) {
    return { title: "News", alternates: { canonical: canonicalPath } };
  }
  return {
    title,
    description:
      "Articoli, riflessioni e commenti del Centro Culturale Blaise Pascal di Reggio Emilia su cultura, fede, educazione, attualità e società.",
    alternates: { canonical: canonicalPath },
  };
}


export default async function ApprofondimentiPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; category?: string }>;
}) {
  const params = await searchParams;
  const page = Number(params.page || "0");
  if (!(await isTemaStorico())) {
    return <ElencoNews site={await getSiteProfile()} pagina={Math.max(0, page || 0)} categoria={params.category || undefined} />;
  }
  const categorySlug = params.category || undefined;

  let items: ApprofondimentoDto[] = [];
  let totalPages = 0;
  let categories: CategoryDto[] = [];
  let error: string | null = null;

  try {
    const [res, cats] = await Promise.all([
      api.approfondimenti.list({ page, size: 12, category: categorySlug }),
      api.categories.list(),
    ]);
    items = res.items;
    totalPages = res.totalPages;
    categories = cats;
  } catch (err) {
    error = String(err);
  }

  return (
    <div>
      {/* Section header */}
      <div className="mb-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] uppercase tracking-wide">
          Approfondimenti
        </h1>
        <div className="mt-3 h-[3px] w-16 bg-[#4a90c4] rounded-full" />
      </div>

      {/* Category filter pills */}
      {categories.length > 0 && (
        <div className="flex gap-2 mb-10 flex-wrap">
          <a
            href="/approfondimenti"
            className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
              !categorySlug
                ? "bg-[#1a3a5c] text-white shadow-md"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            Tutti
          </a>
          {categories
            .filter((c) => c.slug !== "approfondimenti")
            .map((c) => (
              <a
                key={c.id}
                href={`/approfondimenti?category=${c.slug}`}
                className={`px-5 py-2 rounded-full text-sm font-semibold transition-all hover:opacity-90 ${
                  categoryPillColor(c.slug, categorySlug === c.slug)
                }`}
              >
                {c.name}
              </a>
            ))}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 mb-8">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <p className="text-neutral-500 text-center py-12">Nessun approfondimento pubblicato.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {items.map((a) => {
            const d = new Date(a.data);

            return (
              <article
                key={a.id}
                className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 border border-neutral-100 flex flex-col"
              >
                {/* Solo barra colore categoria: le immagini (heroImage/
                    immagine/screenshot) non vengono mostrate nella lista
                    pubblica per scelta editoriale — il valore informativo
                    della griglia resta categoria + titolo + autore. */}
                <a href={`/approfondimenti/${a.slug}`} className="block">
                  <div className="h-2 bg-gradient-to-r from-[#1a3a5c] to-[#4a90c4]" />
                </a>

                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  {/* Categories — escludi la categoria generica "approfondimenti" */}
                  {a.categories && a.categories.filter((c) => c.slug !== "approfondimenti").length > 0 && (
                    <div className="flex gap-1.5 flex-wrap mb-3">
                      {a.categories
                        .filter((c) => c.slug !== "approfondimenti")
                        .map((c) => (
                          <a
                            key={c.id}
                            href={`/approfondimenti?category=${c.slug}`}
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full transition-opacity hover:opacity-80 ${categoryColor(c.slug)}`}
                          >
                            {c.name}
                          </a>
                        ))}
                    </div>
                  )}

                  {/* Title */}
                  <a href={`/approfondimenti/${a.slug}`} className="group/title">
                    <h2 className="font-bold text-[#1a3a5c] group-hover/title:text-[#4a90c4] transition-colors leading-snug text-base sm:text-lg line-clamp-3">
                      {a.titolo}
                    </h2>
                  </a>

                  {/* Meta */}
                  <div className="mt-auto pt-4 text-sm text-neutral-500">
                    <p>
                      {d.toLocaleDateString("it-IT", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                      })}
                      {a.fonte && <> &mdash; {a.fonte}</>}
                    </p>
                    {a.autori && a.autori.length > 0 && (
                      <p className="text-neutral-600 mt-0.5">
                        di {a.autori.join(", ")}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-12 flex gap-2 justify-center flex-wrap">
          {page > 0 && (
            <a
              href={`/approfondimenti?${categorySlug ? `category=${categorySlug}&` : ""}page=${page - 1}`}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 text-sm text-neutral-600 hover:bg-neutral-50 transition-colors"
            >
              &larr; Prec
            </a>
          )}
          {Array.from({ length: totalPages }, (_, i) => (
            <a
              key={i}
              href={`/approfondimenti?${categorySlug ? `category=${categorySlug}&` : ""}page=${i}`}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                i === page
                  ? "bg-[#1a3a5c] text-white shadow-sm"
                  : "border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              {i + 1}
            </a>
          ))}
          {page < totalPages - 1 && (
            <a
              href={`/approfondimenti?${categorySlug ? `category=${categorySlug}&` : ""}page=${page + 1}`}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 text-sm text-neutral-600 hover:bg-neutral-50 transition-colors"
            >
              Succ &rarr;
            </a>
          )}
        </div>
      )}
    </div>
  );
}
