import { api } from "@/lib/api";
import { makeImagesResponsive } from "@/lib/sanitize-html";
import dynamic from "next/dynamic";
import { PageRenderer } from "@/components/PageRenderer";
import { isBlockContent } from "@/components/admin/builder/types";
import { notFound } from "next/navigation";
import { resolveMediaUrl } from "@/lib/media-url";
import { AddToCalendarMenu } from "@/components/AddToCalendarMenu";
import { buildCalendarLinks } from "@/lib/calendar-links";
import JsonLd from "@/components/JsonLd";
import { buildEvent, buildBreadcrumbList } from "@/lib/structured-data";
import type { EventoEsternoDto } from "@/lib/api";
import Image from "next/image";

const AbbiamoIncontratoCompact = dynamic(() =>
  import("@/components/AbbiamoIncontratoCompact").then((m) => m.AbbiamoIncontratoCompact)
);

export const revalidate = 60;

/** media-id → URL servito dal CMS (foto o volantino dell'evento segnalato). */
function mediaUrl(id: string | null | undefined): string | null {
  if (!id) return null;
  return resolveMediaUrl({ id } as unknown as Parameters<typeof resolveMediaUrl>[0]);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<import("next").Metadata> {
  const { slug } = await params;
  let e: EventoEsternoDto;
  try {
    e = await api.eventiEsterni.bySlug(slug);
  } catch {
    return { title: "Evento non trovato" };
  }
  const dateStr = e.data
    ? new Date(e.data).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" })
    : null;
  const desc = (e.description?.trim() ||
    [dateStr, e.location].filter(Boolean).join(" — ") ||
    e.title).slice(0, 200);
  return {
    title: e.title,
    description: desc,
    alternates: { canonical: `/eventi-segnalati/${e.slug}` },
    openGraph: {
      title: e.title,
      description: desc,
      type: "article",
      url: `/eventi-segnalati/${e.slug}`,
      ...(e.data ? { publishedTime: e.data } : {}),
    },
    twitter: { card: "summary_large_image", title: e.title, description: desc },
  };
}

export default async function EventoEsternoDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let e: EventoEsternoDto;
  try {
    e = await api.eventiEsterni.bySlug(slug);
  } catch {
    notFound();
  }

  const contenutoIsBlocks = e.contenuto ? isBlockContent(e.contenuto) : false;
  const contenutoHtml = e.contenuto && !contenutoIsBlocks
    ? makeImagesResponsive(e.contenuto)
    : null;

  const fotoUrl = mediaUrl(e.fotoMediaId);
  const volantinoUrl = mediaUrl(e.volantinoMediaId);
  const eventImageUrl = fotoUrl || volantinoUrl || null;

  const eventLd = buildEvent({
    slug: e.slug,
    titolo: e.title,
    descrizione: e.description,
    data: e.data,
    dataFine: e.dataFine ?? null,
    oraInizio: e.oraInizio ?? null,
    oraFine: e.oraFine ?? null,
    luogo: e.location ?? "",
    indirizzo: e.address ?? null,
    imageUrl: eventImageUrl,
    relatori: [],
    organizzatori: e.organizzatori,
    videoUrl: e.videoUrl,
  });
  const breadcrumbLd = buildBreadcrumbList([
    { name: "Home", url: "/" },
    { name: "Eventi segnalati", url: "/eventi?filter=segnalati" },
    { name: e.title, url: `/eventi-segnalati/${e.slug}` },
  ]);

  const cal = buildCalendarLinks({
    slug: e.slug,
    titolo: e.title,
    data: e.data,
    dataFine: e.dataFine ?? null,
    oraInizio: e.oraInizio ?? null,
    oraFine: e.oraFine ?? null,
    luogo: e.location ?? null,
    indirizzo: e.address ?? null,
    descrizione: e.description ?? null,
    organizzatori: e.organizzatori ?? null,
  });

  return (
    <div className="flex flex-col lg:flex-row gap-10">
      <JsonLd data={eventLd} id="ld-evento-esterno" />
      <JsonLd data={breadcrumbLd} id="ld-evento-esterno-breadcrumb" />
      {/* Main content */}
      <article className="flex-1 min-w-0">
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <a
              href="/eventi?filter=segnalati"
              className="text-sm text-amber-700 hover:text-amber-900 transition-colors"
            >
              &larr; Eventi segnalati
            </a>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-600 text-white px-2.5 py-1 rounded-full">
              Segnalato
            </span>
            {e.daNonPerdere && (
              <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
                In evidenza
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] leading-tight">
            {e.title}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500">
            <span className="flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {new Date(e.data).toLocaleDateString("it-IT", {
                weekday: "long", year: "numeric", month: "long", day: "numeric",
              })}
              {e.dataFine && e.dataFine !== e.data && (
                <>
                  {" → "}
                  {new Date(e.dataFine).toLocaleDateString("it-IT", {
                    day: "numeric", month: "long", year: "numeric",
                  })}
                </>
              )}
            </span>
            {e.oraInizio && (
              <span className="flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {e.oraInizio.slice(0, 5)}
                {e.oraFine ? `–${e.oraFine.slice(0, 5)}` : ""}
              </span>
            )}
            {e.location && (
              <span className="flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {e.location}
              </span>
            )}
          </div>
          {e.organizzatori && (
            <div className="mt-2 text-sm text-neutral-500">Organizzato da: {e.organizzatori}</div>
          )}
          {e.promotori && (
            <div className="mt-1 text-sm text-neutral-500">Promosso da: {e.promotori}</div>
          )}
          {e.address && <div className="mt-1 text-sm text-neutral-500">{e.address}</div>}
          <div className="mt-4">
            <AddToCalendarMenu
              icsUrl={`/api/eventi-segnalati/${encodeURIComponent(e.slug)}/calendar.ics`}
              googleCalendarUrl={cal.googleCalendarUrl}
              outlookUrl={cal.outlookUrl}
            />
          </div>
          <div className="mt-4 h-px bg-neutral-200" />
        </header>

        {fotoUrl && (
          <div className="mb-8">
            <Image
              src={fotoUrl}
              alt={e.title}
              width={1200}
              height={900}
              priority
              sizes="(min-width: 1024px) 720px, 100vw"
              className="w-full h-auto rounded-lg shadow-sm"
            />
          </div>
        )}
        {volantinoUrl && volantinoUrl !== fotoUrl && (
          <div className="mb-8">
            <Image
              src={volantinoUrl}
              alt={`Volantino - ${e.title}`}
              width={1200}
              height={1600}
              sizes="(min-width: 1024px) 720px, 100vw"
              className="w-full h-auto rounded-lg shadow-sm"
            />
          </div>
        )}

        {e.relatori && (
          <div className="mb-8">
            <h2 className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-3">
              Relatori
            </h2>
            <p className="text-sm text-neutral-700">{e.relatori}</p>
          </div>
        )}

        {e.description && (
          <div className="mb-8 text-neutral-700 bg-neutral-50 p-5 rounded-lg border border-neutral-100 leading-relaxed">
            {e.description}
          </div>
        )}

        {contenutoHtml && (
          <div
            className="prose prose-neutral max-w-none"
            dangerouslySetInnerHTML={{ __html: contenutoHtml }}
          />
        )}
        {contenutoIsBlocks && e.contenuto && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8">
            <PageRenderer content={e.contenuto} />
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {e.videoUrl && (
            <a
              href={e.videoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm border border-neutral-200 px-4 py-2.5 rounded-lg hover:bg-neutral-50 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Video
            </a>
          )}
          {e.linkUrl && (
            <a
              href={e.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm border border-amber-300 bg-amber-50 text-amber-800 px-4 py-2.5 rounded-lg hover:bg-amber-100 transition-colors font-semibold"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              Vai all&apos;evento
            </a>
          )}
        </div>
      </article>

      {/* Sidebar */}
      <aside className="lg:w-80 shrink-0">
        <div className="lg:sticky lg:top-24 space-y-6">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#1a3a5c] uppercase tracking-wide mb-2">
              Abbiamo incontrato
            </h2>
            <div className="h-[3px] w-16 bg-amber-500 rounded-full mb-4" />
            <AbbiamoIncontratoCompact autoScrollMs={240000} />
          </div>
        </div>
      </aside>
    </div>
  );
}
