import { api, type ApprofondimentoDto } from "@/lib/api";
import { notFound } from "next/navigation";
import { categoryColor } from "@/lib/category-colors";
import JsonLd from "@/components/JsonLd";
import { buildBreadcrumbList } from "@/lib/structured-data";
import type { Metadata } from "next";

export const revalidate = 60;

/**
 * Pagina hub di un autore esterno (giornalista, opinionista, scrittore)
 * citato negli approfondimenti del Centro Culturale Blaise Pascal.
 *
 * <p><strong>Sobrieta'</strong>: a differenza della pagina relatore, qui
 * NON mostriamo avatar/bio strutturata. L'autore non e' membro del Centro,
 * non possiamo (e non vogliamo) appropriarci della sua biografia. La pagina
 * funziona come un INDICE editoriale: "qui sono raccolti tutti gli articoli
 * di X che il Centro Pascal ha riportato/citato".</p>
 *
 * <p><strong>SEO target</strong>: query "[Nome Autore]" + "Centro Pascal",
 * "[Nome Autore] articoli rassegna stampa", "[Nome Autore] Reggio Emilia"
 * (se l'autore opera anche localmente).</p>
 *
 * <p><strong>Data source</strong>: tutti i fetch via {@code /api/autori/*}
 * — backend scansiona gli approfondimenti e deriva l'autore on-the-fly
 * dal campo {@code autori} (stringa libera split per virgola). Vedi
 * backend {@code AutoreService} per la logica di slugify + matching.</p>
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let autore;
  try {
    autore = await api.autori.bySlug(slug);
  } catch {
    return { title: "Autore non trovato" };
  }
  const desc = `Tutti gli articoli di ${autore.nome} pubblicati o citati dal Centro Culturale Blaise Pascal di Reggio Emilia. ${autore.articleCount} articol${autore.articleCount === 1 ? "o" : "i"} in archivio.`;
  return {
    title: `${autore.nome} — Articoli al Centro Pascal`,
    description: desc.slice(0, 200),
    alternates: { canonical: `/approfondimenti/autore/${slug}` },
    openGraph: {
      title: `${autore.nome} — Centro Culturale Blaise Pascal`,
      description: desc.slice(0, 200),
      type: "profile",
      url: `/approfondimenti/autore/${slug}`,
    },
    twitter: {
      card: "summary",
      title: `${autore.nome} — CC Pascal`,
      description: desc.slice(0, 200),
    },
  };
}

export default async function AutorePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let autore;
  try {
    autore = await api.autori.bySlug(slug);
  } catch {
    notFound();
  }

  // Parallel fetch: articoli + topics (entrambi dipendono solo dal slug)
  const [articoliRes, topicsRes] = await Promise.allSettled([
    api.autori.articoli(slug),
    api.autori.topics(slug),
  ]);
  const articoli: ApprofondimentoDto[] =
    articoliRes.status === "fulfilled" ? articoliRes.value || [] : [];
  const topics: string[] =
    topicsRes.status === "fulfilled" ? topicsRes.value.topics || [] : [];

  // Date estreme degli articoli (sorted DESC dal backend)
  const piuRecente = articoli.length > 0 ? new Date(articoli[0].data) : null;
  const piuVecchio =
    articoli.length > 0 ? new Date(articoli[articoli.length - 1].data) : null;

  // Fonti uniche (testate che hanno pubblicato l'autore)
  const fontiSet = new Set<string>();
  for (const a of articoli) {
    if (a.fonte) fontiSet.add(a.fonte);
  }
  const fontiUniche = Array.from(fontiSet);

  const breadcrumbLd = buildBreadcrumbList([
    { name: "Home", url: "/" },
    { name: "Approfondimenti", url: "/approfondimenti" },
    { name: autore.nome, url: `/approfondimenti/autore/${slug}` },
  ]);

  return (
    <div className="max-w-3xl mx-auto">
      <JsonLd data={breadcrumbLd} id="ld-autore-breadcrumb" />

      {/* ───── HEADER SOBRIO ─────
          No avatar, no bio strutturata. Solo nome + ruolo editoriale +
          conteggio articoli. */}
      <header className="mb-8 pb-6 border-b border-neutral-200">
        <p className="text-xs font-bold text-[#4a90c4] uppercase tracking-[0.15em] mb-2">
          Autore · Articoli citati al Centro Pascal
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#1a3a5c] mb-3">
          {autore.nome}
        </h1>
        <p className="text-neutral-600 text-sm">
          {autore.articleCount} articol{autore.articleCount === 1 ? "o" : "i"} in
          archivio
          {fontiUniche.length > 0 && (
            <>
              {" · pubblicat"}
              {autore.articleCount === 1 ? "o" : "i"} su{" "}
              {fontiUniche.slice(0, 5).join(", ")}
              {fontiUniche.length > 5 && ` e altre ${fontiUniche.length - 5}`}
            </>
          )}
        </p>
      </header>

      {/* ───── INTRO PARAGRAPH SEO ─────
          Frase descrittiva con nome + Centro Pascal + temi + estensione
          temporale. Target query "[Nome] Centro Pascal", "[Nome] articoli". */}
      {articoli.length > 0 && (
        <div className="mb-8 prose prose-neutral max-w-none text-neutral-700 leading-relaxed">
          <p>
            In questa pagina sono raccolti gli articoli di{" "}
            <strong>{autore.nome}</strong> che il{" "}
            <a href="/" className="text-[#1a3a5c] hover:underline">
              Centro Culturale Blaise Pascal
            </a>{" "}
            di <strong>Reggio Emilia</strong> ha segnalato e commentato nella
            propria rassegna stampa
            {piuVecchio && piuRecente && piuVecchio.getTime() !== piuRecente.getTime() ? (
              <>
                , dal{" "}
                <time dateTime={piuVecchio.toISOString()}>
                  {piuVecchio.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}
                </time>{" "}
                al{" "}
                <time dateTime={piuRecente.toISOString()}>
                  {piuRecente.toLocaleDateString("it-IT", { month: "long", year: "numeric" })}
                </time>
              </>
            ) : null}
            .
          </p>
          {topics.length > 0 && (
            <p>
              Gli articoli di {autore.nome.split(" ").slice(-1)[0]} trattano
              principalmente di{" "}
              {topics.map((t, i) => (
                <span key={t}>
                  <strong className="text-[#1a3a5c]">{t}</strong>
                  {i < topics.length - 2 ? ", " : i === topics.length - 2 ? " e " : ""}
                </span>
              ))}
              .
            </p>
          )}
        </div>
      )}

      {/* ───── ARGOMENTI TRATTATI (topics AI) ───── */}
      {topics.length > 0 && (
        <section aria-labelledby="topics-heading" className="mb-10">
          <h2
            id="topics-heading"
            className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-3"
          >
            Argomenti trattati negli articoli di {autore.nome}
          </h2>
          <div className="flex flex-wrap gap-2">
            {topics.map((t) => (
              <span
                key={t}
                className="text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-[#1a3a5c]/8 text-[#1a3a5c] border border-[#1a3a5c]/15"
              >
                {t}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* ───── LISTA ARTICOLI ───── */}
      {articoli.length > 0 ? (
        <section aria-labelledby="articoli-heading">
          <h2
            id="articoli-heading"
            className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-4"
          >
            Articoli
          </h2>
          <div className="space-y-6">
            {articoli.map((a) => {
              const data = a.data
                ? new Date(a.data).toLocaleDateString("it-IT", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })
                : null;
              const excerpt = (a.textExtract || "")
                .trim()
                .replace(/\s+/g, " ")
                .slice(0, 220);
              return (
                <article key={a.slug} className="border-b border-neutral-100 pb-5">
                  {a.categories && a.categories.length > 0 && (
                    <div className="flex gap-1.5 flex-wrap mb-2">
                      {a.categories.map((c) => (
                        <span
                          key={c.id}
                          className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${categoryColor(c.slug)}`}
                        >
                          {c.name}
                        </span>
                      ))}
                    </div>
                  )}
                  <a href={`/approfondimenti/${a.slug}`} className="group">
                    <h3 className="text-lg font-semibold text-[#1a3a5c] group-hover:text-[#4a90c4] transition-colors leading-snug">
                      {a.titolo}
                    </h3>
                  </a>
                  <p className="mt-1 text-xs text-neutral-500">
                    {data}
                    {a.fonte && <> · {a.fonte}</>}
                  </p>
                  {excerpt && (
                    <p className="mt-2 text-sm text-neutral-700 leading-relaxed line-clamp-3">
                      {excerpt}
                      {excerpt.length >= 220 ? "…" : ""}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      ) : (
        <p className="text-neutral-500 text-center py-12">
          Nessun articolo di {autore.nome} in archivio.
        </p>
      )}

      <div className="mt-10">
        <a
          href="/approfondimenti"
          className="text-sm text-neutral-500 hover:text-neutral-900"
        >
          &larr; Torna agli approfondimenti
        </a>
      </div>
    </div>
  );
}
