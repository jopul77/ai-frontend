import { api, type EventoDto, type EventoEsternoDto } from "@/lib/api";
import { isTemaStorico } from "@/lib/pagine-fisse";
import { ElencoAttivita } from "@/themes/consigliere/Pagine";
import { redirect } from "next/navigation";
import { resolveImageUrl, resolveMediaUrl } from "@/lib/media-url";
import Image from "next/image";
import type { Metadata } from "next";

export const revalidate = 60;

const PAGE_SIZE = 12;

/**
 * SEO-FIX (GSC "Pagina duplicata senza URL canonico"):
 *   /eventi accetta ?filter=upcoming|past|all e ?page=N. Senza canonical
 *   esplicito, Google indicizza tutte le combinazioni come pagine separate
 *   e le flagga duplicate. Strategia: canonical SEMPRE a /eventi base.
 *   Le varianti paginate/filtrate restano accessibili ai user (link interni)
 *   ma in SERP appare solo la pagina principale come rappresentante del
 *   cluster. Per la paginazione e' la prassi standard "consolida nel root".
 *
 *   Eccezione futura: se vogliamo che ?filter=past sia indicizzata
 *   indipendentemente (per query specifiche tipo "eventi passati centro
 *   pascal"), si puo' restituire canonical condizionale qui.
 */
export async function generateMetadata(): Promise<Metadata> {
  if (!(await isTemaStorico())) {
    return { title: "Attività", alternates: { canonical: "/eventi" } };
  }
  return {
    title: "Eventi e conferenze a Reggio Emilia",
    description:
      "Conferenze, incontri e mostre del Centro Culturale Blaise Pascal a Reggio Emilia. Cultura, fede e ragione si incontrano dal 1986.",
    alternates: { canonical: "/eventi" },
  };
}

function EventCard({ e, eager }: { e: EventoDto; eager?: boolean }) {
  // Solo media immagine — i PDF (volantini) non si rendono in <img>
  const thumbSrc = resolveImageUrl(e.volantino) || resolveImageUrl(e.foto);
  const d = new Date(e.data);
  const month = d.toLocaleDateString("it-IT", { month: "short" }).toUpperCase();
  const day = d.getDate();

  return (
    <article className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 border border-neutral-100">
      <a href={`/eventi/${e.slug}`} className="block">
        {/* Locandina intera — nessun crop. Width/height 800x1100 = aspect
            tipico locandina A3/A4; class h-auto preserva l'aspect reale
            dell'immagine sorgente. Sizes responsive sul layout grid:
              2 col mobile = 50vw; 3 col sm = 33vw; 4 col lg = 25vw. */}
        <div className="relative overflow-hidden bg-neutral-50">
          {thumbSrc ? (
            <Image
              src={thumbSrc}
              alt={e.titolo}
              width={800}
              height={1100}
              priority={eager}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className="w-full h-auto group-hover:scale-[1.02] transition-transform duration-500"
            />
          ) : (
            <div className="w-full aspect-video flex items-center justify-center text-neutral-300">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
          )}
          {/* Date badge */}
          <div className="absolute top-2 right-2 bg-[#4a90c4] text-white rounded-lg px-2 py-1 text-center leading-tight shadow-md">
            <div className="text-[9px] font-bold uppercase tracking-wide">{month}</div>
            <div className="text-lg font-bold leading-none">{day}</div>
          </div>
          {e.daNonPerdere && (
            // A11y + Design-FIX:
            // - amber-500+white falliva contrasto (1.94:1)
            // - amber-800 passava il contrasto ma si confondeva con la category badge "cultura" (anch'essa amber-800)
            // - bg-[#1a3a5c] (brand blue) + text-white = ~10:1, semanticamente "meta/sistema",
            //   fuori dalla palette categorie quindi nessun conflitto
            <div className="absolute top-2 left-2 bg-[#1a3a5c] text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow-sm">
              In evidenza
            </div>
          )}
        </div>
      </a>
      <div className="p-3 sm:p-4">
        <a href={`/eventi/${e.slug}`}>
          <h2 className="font-bold text-sm text-[#1a3a5c] group-hover:text-[#4a90c4] transition-colors line-clamp-2 leading-snug">
            {e.titolo}
          </h2>
        </a>
        <p className="text-xs text-neutral-500 mt-1.5">
          {d.toLocaleDateString("it-IT", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric",
          })}
          {e.luogo && <> &mdash; {e.luogo}</>}
        </p>
        {e.descrizione && (
          <p className="mt-1.5 text-neutral-600 text-xs line-clamp-2">
            {e.descrizione}
          </p>
        )}
        {e.relatori && e.relatori.length > 0 && (
          <div className="mt-2 flex gap-1 flex-wrap">
            {e.relatori.map((r) => {
              // V32: hubEnabled=false -> render senza link.
              const hubEnabled = r.hubEnabled !== false;
              return hubEnabled ? (
                <a
                  key={r.id}
                  href={`/eventi/relatore/${r.slug}`}
                  className="text-[10px] bg-[#1a3a5c]/5 text-[#1a3a5c] px-1.5 py-0.5 rounded-full hover:bg-[#1a3a5c]/10 transition-colors"
                >
                  {r.nome}
                </a>
              ) : (
                <span
                  key={r.id}
                  className="text-[10px] bg-neutral-50 text-neutral-600 px-1.5 py-0.5 rounded-full"
                >
                  {r.nome}
                </span>
              );
            })}
          </div>
        )}
      </div>
    </article>
  );
}

/** Locandina dell'evento esterno: foto o volantino come media-id → URL. */
function eePosterUrl(e: EventoEsternoDto): string | null {
  const id = e.fotoMediaId ?? e.volantinoMediaId;
  if (!id) return null;
  return resolveMediaUrl({ id } as unknown as Parameters<typeof resolveMediaUrl>[0]);
}

/** Card per un evento esterno (segnalato). Relatori = testo libero. */
function EventoEsternoCard({ e, eager }: { e: EventoEsternoDto; eager?: boolean }) {
  const thumbSrc = eePosterUrl(e);
  const d = e.data ? new Date(e.data) : null;
  const month = d ? d.toLocaleDateString("it-IT", { month: "short" }).toUpperCase() : "";
  const day = d ? d.getDate() : "";

  // urlEsterna (linkUrl) vince; altrimenti la nostra pagina di dettaglio.
  const cardHref = e.linkUrl || `/eventi-segnalati/${e.slug}`;
  const external = !!e.linkUrl;

  const media = (
    <div className="relative overflow-hidden bg-neutral-50">
      {thumbSrc ? (
        <Image
          src={thumbSrc}
          alt={e.title}
          width={800}
          height={1100}
          priority={eager}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
          className="w-full h-auto group-hover:scale-[1.02] transition-transform duration-500"
        />
      ) : (
        <div className="w-full aspect-video flex items-center justify-center text-neutral-300">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      )}
      {d && (
        <div className="absolute top-2 right-2 bg-amber-600 text-white rounded-lg px-2 py-1 text-center leading-tight shadow-md">
          <div className="text-[9px] font-bold uppercase tracking-wide">{month}</div>
          <div className="text-lg font-bold leading-none">{day}</div>
        </div>
      )}
      {/* Badge "Segnalato": accento ambra, distinto dal blu dei nostri eventi. */}
      <div className="absolute top-2 left-2 bg-amber-600 text-white text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded shadow-sm">
        Segnalato
      </div>
    </div>
  );

  return (
    <article className="group bg-white rounded-xl overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 border border-neutral-100">
      <a
        href={cardHref}
        {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        className="block"
      >
        {media}
      </a>
      <div className="p-3 sm:p-4">
        <h2 className="font-bold text-sm text-[#1a3a5c] line-clamp-2 leading-snug">
          <a
            href={cardHref}
            {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="hover:text-amber-700 transition-colors"
          >
            {e.title}
          </a>
        </h2>
        <p className="text-xs text-neutral-500 mt-1.5">
          {d &&
            d.toLocaleDateString("it-IT", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          {e.oraInizio && <> &middot; ore {e.oraInizio.slice(0, 5)}</>}
          {e.location && <> &mdash; {e.location}</>}
        </p>
        {e.relatori && (
          <p className="mt-1.5 text-xs text-neutral-600 line-clamp-1">
            <span className="font-semibold">Con:</span> {e.relatori}
          </p>
        )}
        {e.promotori && (
          <p className="mt-1 text-[11px] text-neutral-400 line-clamp-1">Promosso da {e.promotori}</p>
        )}
        {e.linkUrl && (
          <p className="mt-2 text-[11px] font-semibold text-amber-700">↗ Vai all&apos;evento</p>
        )}
      </div>
    </article>
  );
}

const FILTERS = ["all", "upcoming", "past", "segnalati"] as const;
type EventiFilter = (typeof FILTERS)[number];

export default async function EventiPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  const params = await searchParams;
  if (!(await isTemaStorico())) {
    return <ElencoAttivita pagina={Math.max(0, Number(params.page || "0") || 0)} />;
  }
  const rawFilter = params.filter;
  const filter: EventiFilter = (FILTERS as readonly string[]).includes(rawFilter ?? "")
    ? (rawFilter as EventiFilter)
    : "all";
  const isSegnalati = filter === "segnalati";
  const page = Math.max(0, Number(params.page || "0") || 0);

  let eventi: EventoDto[] = [];
  let esterni: EventoEsternoDto[] = [];
  let totalPages = 0;
  let error: string | null = null;

  try {
    if (isSegnalati) {
      const res = await api.eventiEsterni.list({ page, size: PAGE_SIZE });
      esterni = res.items;
      totalPages = res.totalPages;
    } else {
      const res = await api.eventi.list({ filter, page, size: PAGE_SIZE });
      eventi = res.items;
      totalPages = res.totalPages;
    }
  } catch (err) {
    console.error("[EventiPage] fetch error:", err);
    error = String(err);
  }

  if (!error && totalPages > 0 && page > totalPages - 1) {
    redirect(`/eventi?filter=${filter}&page=${Math.max(0, totalPages - 1)}`);
  }

  const isEmpty = isSegnalati ? esterni.length === 0 : eventi.length === 0;

  return (
    <div>
      {/* Section header */}
      <div className="mb-10">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] uppercase tracking-wide">
          Eventi
        </h1>
        <div className="mt-3 h-[3px] w-16 bg-[#4a90c4] rounded-full" />
      </div>

      {/* Filtri */}
      <div className="flex gap-2 mb-10 flex-wrap">
        {FILTERS.map((f) => (
          <a
            key={f}
            href={`/eventi?filter=${f}`}
            className={`px-5 py-2 rounded-full text-sm font-semibold transition-all ${
              filter === f
                ? "bg-[#1a3a5c] text-white shadow-md"
                : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
            }`}
          >
            {f === "all" ? "Tutti" : f === "upcoming" ? "Prossimi" : f === "past" ? "Passati" : "Segnalati"}
          </a>
        ))}
      </div>

      {isSegnalati && (
        <p className="-mt-6 mb-8 text-sm text-neutral-500">
          Eventi esterni che segnaliamo, organizzati da altre realtà.
        </p>
      )}

      {error && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 mb-8">
          {error}
        </div>
      )}

      {isEmpty ? (
        <p className="text-neutral-500 text-center py-12">
          {isSegnalati ? "Nessun evento segnalato al momento." : "Nessun evento trovato."}
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {isSegnalati
            ? esterni.map((e, i) => <EventoEsternoCard key={e.id} e={e} eager={i < 4} />)
            : eventi.map((e, i) => <EventCard key={e.id} e={e} eager={i < 4} />)}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-12 flex gap-2 justify-center flex-wrap">
          {page > 0 && (
            <a
              href={`/eventi?filter=${filter}&page=${page - 1}`}
              className="px-3 py-1.5 rounded-lg border border-neutral-200 text-sm text-neutral-600 hover:bg-neutral-50 transition-colors"
            >
              &larr; Prec
            </a>
          )}
          {Array.from({ length: totalPages }, (_, i) => (
            <a
              key={i}
              href={`/eventi?filter=${filter}&page=${i}`}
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
              href={`/eventi?filter=${filter}&page=${page + 1}`}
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
