import { api } from "@/lib/api";
import { isTemaStorico } from "@/lib/pagine-fisse";
import { DettaglioAttivita } from "@/themes/consigliere/Pagine";
import { makeImagesResponsive } from "@/lib/sanitize-html";
import { AbbiamoIncontrato } from "@/components/AbbiamIncontrato";
import dynamic from "next/dynamic";
import { ImageGalleryBlock } from "@/components/GalleryBlocks";
import { PageRenderer } from "@/components/PageRenderer";
import { isBlockContent } from "@/components/admin/builder/types";
import { notFound } from "next/navigation";
import { resolveMediaUrl, resolveImageUrl, isImageMedia } from "@/lib/media-url";
import { AddToCalendarMenu } from "@/components/AddToCalendarMenu";
import { buildCalendarLinks } from "@/lib/calendar-links";
import JsonLd from "@/components/JsonLd";
import { buildEvent, buildBreadcrumbList, buildVideoObject } from "@/lib/structured-data";
import { youtubeIdOf, youtubeThumbnail } from "@/lib/youtube";
import Image from "next/image";

// Perf: lazy-load below-fold (non LCP) — EventoMediaSections/Sidebar/Compact
// sono client components renderizzati sotto la fold della pagina evento.
// Page e' server component → ssr resta abilitato (default), dynamic spezza
// solo il chunk client lato hydration.
const AbbiamoIncontratoCompact = dynamic(() =>
  import("@/components/AbbiamoIncontratoCompact").then((m) => m.AbbiamoIncontratoCompact)
);
const EventoMediaSections = dynamic(() =>
  import("@/components/EventoMediaSections").then((m) => m.EventoMediaSections)
);
const EventoMediaSidebar = dynamic(() =>
  import("@/components/EventoMediaSidebar").then((m) => m.EventoMediaSidebar)
);

export const revalidate = 60;

/**
 * SEO / GEO metadata dinamici per l'evento.
 *   - title: "{titolo} — CC Blaise Pascal" (il template e' in root layout)
 *   - description: descrizione evento o titolo come fallback
 *   - canonical: URL assoluto della pagina
 *   - openGraph/twitter: ereditano l'og:image da opengraph-image.tsx
 *     co-located + override description con quella specifica dell'evento
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<import("next").Metadata> {
  const { slug } = await params;
  let evento;
  try {
    evento = await api.eventi.bySlug(slug);
  } catch {
    return { title: "Evento non trovato" };
  }
  const dateStr = evento.data
    ? new Date(evento.data).toLocaleDateString("it-IT", {
        day: "numeric", month: "long", year: "numeric",
      })
    : null;
  const desc = (evento.descrizione?.trim() ||
    [dateStr, evento.luogo].filter(Boolean).join(" — ") ||
    evento.titolo).slice(0, 200);
  return {
    title: evento.titolo,
    description: desc,
    alternates: {
      canonical: `/eventi/${evento.slug}`,
      // Versione markdown per crawler LLM (ChatGPT Search, Perplexity, ...).
      // Quei crawler cercano <link rel="alternate" type="text/markdown">
      // nel <head> e fanno fetch della versione MD invece di parsare l'HTML.
      types: { "text/markdown": `/api/llm/eventi/${evento.slug}` },
    },
    openGraph: {
      title: evento.titolo,
      description: desc,
      type: "article", // OG non ha un tipo "event" → article e' il piu' vicino
      url: `/eventi/${evento.slug}`,
      ...(evento.data ? { publishedTime: evento.data } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: evento.titolo,
      description: desc,
    },
  };
}

export default async function EventoDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  let evento;
  try {
    evento = await api.eventi.bySlug(slug);
  } catch {
    notFound();
  }

  if (!(await isTemaStorico())) {
    return <DettaglioAttivita attivita={evento} />;
  }

  const contenutoIsBlocks = evento.contenuto ? isBlockContent(evento.contenuto) : false;
  const contenutoHtml = evento.contenuto && !contenutoIsBlocks
    ? makeImagesResponsive(evento.contenuto)
    : null;

  // Risolvi URL media — filtra i PDF dalle immagini
  const fotoUrl = resolveImageUrl(evento.foto);
  const volantinoImgUrl = resolveImageUrl(evento.volantino);
  // Se il volantino è un PDF, offri il download invece di mostrarlo come immagine
  const volantinoPdfUrl = evento.volantino && !isImageMedia(evento.volantino)
    ? resolveMediaUrl(evento.volantino)
    : null;
  const galleryUrls = evento.gallery?.map((img) => resolveImageUrl(img)) ?? [];

  // SEO / GEO — schema.org/Event + BreadcrumbList JSON-LD.
  //   Da' a Google il rich event card e agli LLM (ChatGPT, Perplexity,
  //   ecc.) i fatti strutturati per citare l'evento nelle risposte.
  //   L'immagine preferita: foto > volantino > nessuna (mai broken URL).
  const eventImageUrl = fotoUrl || volantinoImgUrl || null;
  const eventLd = buildEvent({
    slug: evento.slug,
    titolo: evento.titolo,
    descrizione: evento.descrizione,
    data: evento.data,
    dataFine: evento.dataFine ?? null,
    oraInizio: evento.oraInizio ?? null,
    oraFine: evento.oraFine ?? null,
    luogo: evento.luogo,
    indirizzo: evento.indirizzo ?? null,
    imageUrl: eventImageUrl,
    relatori: evento.relatori?.map((r) => ({ nome: r.nome, slug: r.slug })) ?? [],
    organizzatori: evento.organizzatori,
    videoUrl: evento.videoUrl,
  });
  const breadcrumbLd = buildBreadcrumbList([
    { name: "Home", url: "/" },
    { name: "Eventi", url: "/eventi" },
    { name: evento.titolo, url: `/eventi/${evento.slug}` },
  ]);

  // SEO-FIX (Google SC "Video non si trova su una pagina di visualizzazione"):
  //   gli iframe YouTube embed sull'event page non avevano VideoObject schema
  //   — Google li vedeva ma non li indicizzava come risultati video. Per ogni
  //   video YouTube embeddato (sia evento.videoUrl che mediaItems VIDEO_URL)
  //   emettiamo VideoObject con:
  //   - contentUrl → /video/{id} (la nostra canonical "watch page")
  //   - embedUrl → l'URL dell'iframe (youtube-nocookie)
  //   - thumbnailUrl, name, description derivati dal contesto evento
  //   La watch page /video/[id] gia' ha il proprio VideoObject (vedi task #45);
  //   qui aggiungiamo un riferimento DUPLICATO per consentire a Google di
  //   capire che il video di questa pagina ha una watch page dedicata.
  const videoIds = new Set<string>();
  const videoLds: ReturnType<typeof buildVideoObject>[] = [];
  const addVideo = (rawUrl: string | null | undefined, title: string) => {
    if (!rawUrl) return;
    const id = youtubeIdOf(rawUrl);
    if (!id || videoIds.has(id)) return;
    videoIds.add(id);
    const thumb = youtubeThumbnail(rawUrl, "hq")
      || `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
    videoLds.push(buildVideoObject({
      videoId: id,
      title,
      description: evento.descrizione || title,
      thumbnailUrl: thumb,
      embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      watchUrl: `https://ccpascal.it/video/${id}`,
      uploadDate: evento.data,
    }));
  };
  addVideo(evento.videoUrl, evento.titolo);
  for (const m of evento.mediaItems || []) {
    if (m.mediaType === "VIDEO_URL" && m.externalUrl) {
      addVideo(m.externalUrl, m.title || evento.titolo);
    }
  }

  return (
    <div className="flex flex-col lg:flex-row gap-10">
      <JsonLd data={eventLd} id="ld-event" />
      <JsonLd data={breadcrumbLd} id="ld-event-breadcrumb" />
      {videoLds.map((vld, i) => (
        <JsonLd key={`ld-video-${i}`} data={vld} id={`ld-event-video-${i}`} />
      ))}
      {/* Main content */}
      <article className="flex-1 min-w-0">
        <header className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <a
              href="/eventi"
              className="text-sm text-[#4a90c4] hover:text-[#1a3a5c] transition-colors"
            >
              &larr; Eventi
            </a>
            {evento.daNonPerdere && (
              <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
                In evidenza
              </span>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] leading-tight">
            {evento.titolo}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-500">
            <span className="flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              {new Date(evento.data).toLocaleDateString("it-IT", {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
              {/* E3 — multi-day: mostra "→ data fine" se popolata e diversa dalla data inizio */}
              {evento.dataFine && evento.dataFine !== evento.data && (
                <>
                  {" → "}
                  {new Date(evento.dataFine).toLocaleDateString("it-IT", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </>
              )}
            </span>
            {/* E3 — orario se popolato (HH:mm dal backend, mostriamo "21:00" o "21:00–23:00") */}
            {evento.oraInizio && (
              <span className="flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {evento.oraInizio.slice(0, 5)}
                {evento.oraFine ? `–${evento.oraFine.slice(0, 5)}` : ""}
              </span>
            )}
            {evento.luogo && (
              <span className="flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                {evento.luogo}
              </span>
            )}
          </div>
          {evento.organizzatori && (
            <div className="mt-2 text-sm text-neutral-500">
              Organizzato da: {evento.organizzatori}
            </div>
          )}
          {/* E3 — indirizzo completo per chi vuole arrivare in macchina o cercare la sede */}
          {evento.indirizzo && (
            <div className="mt-1 text-sm text-neutral-500">
              {evento.indirizzo}
            </div>
          )}
          {/* E4 — bottone "Aggiungi al calendario" — dropdown con scelta tra
              Google Calendar (deep link), Apple Calendar (.ics nativo) e
              Outlook Web. Il file .ics viene servito da
              /api/eventi/[slug]/calendar.ics e funziona anche per Outlook
              desktop / Thunderbird. */}
          {(() => {
            const cal = buildCalendarLinks({
              slug,
              titolo: evento.titolo,
              data: evento.data,
              dataFine: evento.dataFine ?? null,
              oraInizio: evento.oraInizio ?? null,
              oraFine: evento.oraFine ?? null,
              luogo: evento.luogo ?? null,
              indirizzo: evento.indirizzo ?? null,
              descrizione: evento.descrizione ?? null,
              organizzatori: evento.organizzatori ?? null,
            });
            return (
              <div className="mt-4">
                <AddToCalendarMenu
                  icsUrl={cal.icsUrl}
                  googleCalendarUrl={cal.googleCalendarUrl}
                  outlookUrl={cal.outlookUrl}
                />
              </div>
            );
          })()}
          <div className="mt-4 h-px bg-neutral-200" />
        </header>

        {/* Foto — intera, nessun crop. LCP candidate detail evento.
            Usiamo width/height a banda larga (1200x900) e {@code sizes}
            che corrisponde alla colonna main 720px desktop / full mobile —
            Next genera srcset AVIF/WebP appropriato. {@code priority} per
            iniziare il fetch dell'immagine prima della hydration. */}
        {fotoUrl && (
          <div className="mb-8">
            <Image
              src={fotoUrl}
              alt={evento.titolo}
              width={1200}
              height={900}
              priority
              sizes="(min-width: 1024px) 720px, 100vw"
              className="w-full h-auto rounded-lg shadow-sm"
            />
          </div>
        )}
        {/* Volantino immagine — sotto la foto, sotto-fold normalmente,
            quindi nessun priority. Same sizing del banner. */}
        {volantinoImgUrl && volantinoImgUrl !== fotoUrl && (
          <div className="mb-8">
            <Image
              src={volantinoImgUrl}
              alt={`Volantino - ${evento.titolo}`}
              width={1200}
              height={1600}
              sizes="(min-width: 1024px) 720px, 100vw"
              className="w-full h-auto rounded-lg shadow-sm"
            />
          </div>
        )}
        {/* Volantino PDF — link al download */}
        {volantinoPdfUrl && (
          <div className="mb-6">
            <a
              href={volantinoPdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm border border-neutral-200 px-4 py-2.5 rounded-lg hover:bg-neutral-50 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Scarica volantino (PDF)
            </a>
          </div>
        )}

        {/* Gallery — BUG-FIX gallery-lightbox-navigation:
            Pre-fix era una grid statica di <img>: cliccare non faceva
            nulla, e l'utente doveva tornare indietro per ogni foto.
            Ora usiamo ImageGalleryBlock (gia' usato dal PageBuilder)
            che apre una lightbox full-screen con:
              - frecce prev/next visibili
              - navigazione tastiera (← → Esc)
              - contatore "n / total"
              - body scroll lock mentre la lightbox e' aperta
              - chiusura cliccando lo sfondo */}
        {galleryUrls.filter(Boolean).length > 0 && (
          <div className="mb-8">
            <ImageGalleryBlock
              items={
                evento.gallery
                  ?.map((img, i) =>
                    galleryUrls[i]
                      ? { url: galleryUrls[i]!, alt: img.filename }
                      : null,
                  )
                  .filter((x): x is { url: string; alt: string } => x !== null) ?? []
              }
              layout="grid"
              columns={3}
            />
          </div>
        )}

        {/* Allegati media V13: video (YouTube/embed), gallery, PDF, slide, note */}
        <EventoMediaSections items={evento.mediaItems} />

        {evento.relatori && evento.relatori.length > 0 && (
          <div className="mb-8">
            {/* A11y: h3 → h2 (stesso livello di EventoMediaSections). Colore
                text-neutral-400 → text-neutral-500 per WCAG AA su bg-white. */}
            <h2 className="text-xs font-bold text-neutral-500 uppercase tracking-[0.15em] mb-3">
              Relatori
            </h2>
            <div className="flex gap-2 flex-wrap">
              {evento.relatori.map((r) => {
                // V32: se la redazione ha spento la pagina pubblica del relatore
                // (hubEnabled=false), renderizziamo SOLO il nome senza link —
                // evita 404 ai motori di ricerca / utenti e rispetta la scelta
                // editoriale di non creare un hub indicizzabile.
                const hubEnabled = r.hubEnabled !== false;
                return hubEnabled ? (
                  <a
                    key={r.id}
                    href={`/eventi/relatore/${r.slug}`}
                    className="bg-[#1a3a5c]/5 text-[#1a3a5c] px-3 py-1.5 rounded-full hover:bg-[#1a3a5c]/10 text-sm font-medium transition-colors"
                  >
                    {r.nome}
                  </a>
                ) : (
                  <span
                    key={r.id}
                    className="bg-neutral-50 text-neutral-700 px-3 py-1.5 rounded-full text-sm font-medium"
                  >
                    {r.nome}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {evento.descrizione && (
          <div className="mb-8 text-neutral-700 bg-neutral-50 p-5 rounded-lg border border-neutral-100 leading-relaxed">
            {evento.descrizione}
          </div>
        )}

        {contenutoHtml && (
          <div
            className="prose prose-neutral max-w-none"
            dangerouslySetInnerHTML={{ __html: contenutoHtml }}
          />
        )}
        {contenutoIsBlocks && evento.contenuto && (
          <div className="-mx-4 sm:-mx-6 lg:-mx-8">
            {/* I blocchi "full-width" gestiscono il proprio padding; quelli
                normali sono già centrati con max-w-4xl dal PageRenderer. */}
            <PageRenderer content={evento.contenuto} />
          </div>
        )}

        <div className="mt-8 flex flex-wrap gap-3">
          {evento.videoUrl && (
            <a
              href={evento.videoUrl}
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
          {evento.linkUrl && (
            <a
              href={evento.linkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm border border-neutral-200 px-4 py-2.5 rounded-lg hover:bg-neutral-50 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-neutral-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
              Link esterno
            </a>
          )}
        </div>
      </article>

      {/* Sidebar */}
      <aside className="lg:w-80 shrink-0">
        <div className="lg:sticky lg:top-24 space-y-6">
          {(() => {
            const sidebarMode = evento.sidebarMode ?? "compact";
            const mediaPosition = evento.mediaPosition ?? "above";
            const sidebarScrollMs = evento.sidebarScrollMs ?? 240000;
            const hasMedia = evento.mediaItems && evento.mediaItems.length > 0;

            const mediaBlock = hasMedia && mediaPosition !== "hidden" ? (
              <EventoMediaSidebar items={evento.mediaItems} />
            ) : null;

            const abbiamoBlock = sidebarMode === "hidden" ? null : (
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[#1a3a5c] uppercase tracking-wide mb-2">
                  Abbiamo incontrato
                </h2>
                <div className="h-[3px] w-16 bg-[#4a90c4] rounded-full mb-4" />
                {sidebarMode === "compact"
                  ? <AbbiamoIncontratoCompact autoScrollMs={sidebarScrollMs} />
                  : <AbbiamoIncontrato />}
              </div>
            );

            return mediaPosition === "below"
              ? <>{abbiamoBlock}{mediaBlock}</>
              : <>{mediaBlock}{abbiamoBlock}</>;
          })()}
        </div>
      </aside>
    </div>
  );
}
