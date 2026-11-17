/**
 * Renderer lato pubblico per le pagine costruite col page builder.
 * Deserializza i blocchi JSON e li renderizza come componenti React.
 */

import Image from "next/image"; // Perf: <Image> per blocco image + logo donationBanner
import dynamic from "next/dynamic"; // Perf: lazy-load blocchi pesanti below-fold
import {
  type Block,
  deserializeBlocks,
  isBlockContent,
} from "@/components/admin/builder/types";
import { HeroCarouselBlock } from "@/components/HeroCarouselBlock";
import { EventsGridBlock } from "@/components/EventsGridBlock";
import { EventiEsterniBlock } from "@/components/EventiEsterniBlock";
import { EventoPromoBlock } from "@/components/EventoPromoBlock";
import { ApprofondimentiGridBlock } from "@/components/ApprofondimentiGridBlock";
import { SpeakersCloudBlock } from "@/components/SpeakersCloudBlock";
import { HomeBlockRefRenderer } from "@/components/HomeBlockRefRenderer";
import { ScrollReveal } from "@/components/ScrollReveal";
import YouTubeFacade from "@/components/YouTubeFacade";

// Perf: lazy-load below-fold (non LCP) — MediaStripBlock e i gallery sono
// blocchi pesanti renderizzati condizionalmente, in genere sotto la fold.
// PageRenderer e' server component → niente { ssr:false } (non supportato),
// ma il dynamic spezza il chunk client lato hydration → riduce il JS iniziale.
const MediaStripBlock = dynamic(() => import("@/components/MediaStripBlock").then((m) => m.MediaStripBlock));
const ImageGalleryBlock = dynamic(() => import("@/components/GalleryBlocks").then((m) => m.ImageGalleryBlock));
const VideoGalleryBlock = dynamic(() => import("@/components/GalleryBlocks").then((m) => m.VideoGalleryBlock));
const AudioGalleryBlock = dynamic(() => import("@/components/GalleryBlocks").then((m) => m.AudioGalleryBlock));
const QuoteGalleryBlock = dynamic(() => import("@/components/GalleryBlocks").then((m) => m.QuoteGalleryBlock));

interface PageRendererProps {
  content: string;
}

export function PageRenderer({ content }: PageRendererProps) {
  if (!isBlockContent(content)) {
    // Fallback: contenuto HTML puro
    return (
      <div
        className="prose prose-neutral max-w-4xl mx-auto prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4]"
        dangerouslySetInnerHTML={{ __html: content }}
      />
    );
  }

  const blocks = deserializeBlocks(content);

  return (
    <div className="space-y-0">
      {blocks.map((block) => (
        <RenderBlock key={block.id} block={block} />
      ))}
    </div>
  );
}

/** Blocchi che devono occupare tutta la larghezza del main (no max-w-4xl) */
const FULL_WIDTH_BLOCKS = new Set([
  "heroCarousel",
  "eventsGrid",
  "eventiEsterni",
  "approfondimentiGrid",
  "donationBanner",
  "socialCta",
  "speakersCloud",
  "hero",
  "youtubeGallery",
  "quote",
  "mediaStrip",
  "imageGallery",
  "videoGallery",
  "audioGallery",
  "quoteGallery",
  "homeBlockRef",
]);

function RenderBlock({ block }: { block: Block }) {
  const isFullWidth = FULL_WIDTH_BLOCKS.has(block.type);

  const inner = <RenderBlockInner block={block} />;

  if (!isFullWidth) {
    // Blocchi normali: mantieni larghezza contenuto ottimale per lettura
    return (
      <div className="max-w-4xl mx-auto">
        {inner}
      </div>
    );
  }

  return inner;
}

function RenderBlockInner({ block }: { block: Block }) {
  switch (block.type) {
    case "text":
      return (
        <div
          className={`prose prose-neutral max-w-none prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4] ${block.props.className || ""}`}
          dangerouslySetInnerHTML={{ __html: block.props.html }}
        />
      );

    case "image":
      return (
        <figure className={block.props.className || ""}>
          {block.props.src && (
            // Perf: blocco image PageBuilder — block.props non ha width/height,
            // usiamo default 1200x800 (3:2). w-full + h-auto preserva il layout.
            <Image
              src={block.props.src}
              alt={block.props.alt}
              width={1200}
              height={800}
              sizes="(min-width: 1024px) 720px, 100vw"
              className={`w-full h-auto ${block.props.rounded ? "rounded-xl" : ""} ${block.props.shadow ? "shadow-lg" : ""}`}
            />
          )}
          {block.props.caption && (
            <figcaption className="text-sm text-neutral-500 mt-2 text-center">
              {block.props.caption}
            </figcaption>
          )}
        </figure>
      );

    case "hero":
      return (
        <section
          className={`relative overflow-hidden rounded-2xl ${block.props.className || ""}`}
          style={{
            backgroundColor: block.props.bgColor || "#1a3a5c",
            backgroundImage: block.props.bgImage ? `url(${block.props.bgImage})` : undefined,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {block.props.overlay && block.props.bgImage && (
            <div className="absolute inset-0 bg-black/40" />
          )}
          <div
            className={`relative z-10 px-8 py-16 sm:px-12 sm:py-20 ${
              block.props.align === "left" ? "text-left" : block.props.align === "right" ? "text-right" : "text-center"
            }`}
            style={{ color: block.props.textColor || "#ffffff" }}
          >
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3 leading-tight">
              {block.props.title}
            </h2>
            {block.props.subtitle && (
              <p className="text-lg opacity-80 max-w-2xl mx-auto">{block.props.subtitle}</p>
            )}
            {block.props.ctaText && block.props.ctaUrl && (
              <a
                href={block.props.ctaUrl}
                className="inline-block mt-6 bg-white/20 backdrop-blur-sm px-8 py-3 rounded-lg font-semibold hover:bg-white/30 transition-colors"
              >
                {block.props.ctaText}
              </a>
            )}
          </div>
        </section>
      );

    case "columns":
      return (
        <div
          className={`grid gap-6 ${block.props.className || ""}`}
          style={{ gridTemplateColumns: `repeat(${block.props.columns.length}, 1fr)` }}
        >
          {block.props.columns.map((col, i) => (
            <div
              key={i}
              className="prose prose-neutral max-w-none prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4]"
              dangerouslySetInnerHTML={{ __html: col.html }}
            />
          ))}
        </div>
      );

    case "video": {
      const embedUrl = getYouTubeEmbedUrl(block.props.url);
      return (
        <div className={block.props.className || ""}>
          {embedUrl ? (
            // Perf-FIX: facade click-to-play invece di iframe eager (vedi YouTubeFacade.tsx)
            <div className="relative aspect-video rounded-xl overflow-hidden shadow-lg bg-black">
              <YouTubeFacade
                embedUrl={embedUrl}
                thumbnailSourceUrl={block.props.url}
                title={block.props.caption || "Video"}
              />
            </div>
          ) : block.props.url ? (
            <video controls src={block.props.url} className="w-full rounded-xl" />
          ) : null}
          {block.props.caption && (
            <p className="text-sm text-neutral-500 text-center mt-2">{block.props.caption}</p>
          )}
        </div>
      );
    }

    case "quote": {
      const quoteHref = block.props.href?.trim();
      const quoteExternal = !!quoteHref && /^https?:\/\//i.test(quoteHref);
      const quoteNewTab = block.props.hrefNewTab ?? quoteExternal;
      const quoteInner =
        block.props.variant === "section" ? (
          <section className={`bg-gradient-to-r from-[#f8f6f3] to-[#f0ece6] border-y border-neutral-200/50 ${block.props.className || ""}`}>
            <ScrollReveal className="max-w-4xl mx-auto px-4 sm:px-8 py-14 sm:py-20 text-center">
              <blockquote>
                <p className="text-xl sm:text-2xl lg:text-3xl font-light italic text-[#1a3a5c] leading-relaxed max-w-3xl mx-auto">
                  &ldquo;{block.props.text}&rdquo;
                </p>
                {block.props.author && (
                  <footer className="mt-6 text-sm sm:text-base text-[#4a90c4] font-semibold tracking-wide">
                    — {block.props.author}
                  </footer>
                )}
              </blockquote>
              <div className="mt-6 flex justify-center">
                <div className="w-12 h-px bg-[#4a90c4]/40" />
              </div>
            </ScrollReveal>
          </section>
        ) : (
          <blockquote className={`max-w-4xl mx-auto border-l-4 border-[#4a90c4] pl-5 sm:pl-6 py-2 my-8 ${block.props.className || ""}`}>
            <p className="italic text-neutral-700 text-lg leading-relaxed">
              &ldquo;{block.props.text}&rdquo;
            </p>
            {block.props.author && (
              <footer className="mt-3 font-semibold text-neutral-500">
                — {block.props.author}
              </footer>
            )}
          </blockquote>
        );

      if (!quoteHref) return quoteInner;
      return (
        <a
          href={quoteHref}
          {...(quoteNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          aria-label={block.props.text}
          className="block text-inherit no-underline cursor-pointer transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4a90c4]/50 rounded-lg"
        >
          {quoteInner}
        </a>
      );
    }

    case "cta":
      return (
        <section
          className={`rounded-2xl px-8 py-10 sm:px-12 sm:py-14 text-center ${block.props.className || ""}`}
          style={{
            backgroundColor: block.props.bgColor || "#1a3a5c",
            color: block.props.textColor || "#ffffff",
          }}
        >
          <h3 className="text-2xl font-bold mb-2">{block.props.title}</h3>
          {block.props.description && (
            <p className="opacity-80 mb-6 max-w-xl mx-auto">{block.props.description}</p>
          )}
          <a
            href={block.props.buttonUrl}
            className="inline-block bg-white/20 backdrop-blur-sm px-8 py-3 rounded-lg font-semibold hover:bg-white/30 transition-colors"
          >
            {block.props.buttonText}
          </a>
        </section>
      );

    case "spacer":
      return <div style={{ height: block.props.height }} />;

    case "html":
      return (
        <div
          className={`prose prose-neutral max-w-none ${block.props.className || ""}`}
          dangerouslySetInnerHTML={{ __html: block.props.code }}
        />
      );

    case "cards":
      return (
        <div
          className={`grid gap-6 ${block.props.className || ""}`}
          style={{ gridTemplateColumns: `repeat(${block.props.columns || 3}, 1fr)` }}
        >
          {block.props.cards.map((card, i) => (
            <div
              key={i}
              className="text-center p-6 rounded-xl border border-neutral-100"
              style={{ backgroundColor: card.bgColor || "#f9fafb" }}
            >
              {card.icon && <div className="text-3xl mb-3">{card.icon}</div>}
              <h4 className="font-bold text-[#1a3a5c] mb-2">{card.title}</h4>
              <p className="text-sm text-neutral-600">{card.description}</p>
            </div>
          ))}
        </div>
      );

    case "map":
      return (
        <div className={`rounded-2xl overflow-hidden shadow-lg border border-neutral-200 ${block.props.className || ""}`}>
          {block.props.address && (
            <div className="bg-neutral-50 px-4 py-2.5 border-b border-neutral-200 flex items-center gap-2 text-sm text-neutral-600">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {block.props.address}
            </div>
          )}
          {block.props.embedUrl ? (
            <iframe
              src={block.props.embedUrl}
              width="100%"
              height={block.props.height || 400}
              style={{ border: 0 }}
              allowFullScreen
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              title={block.props.address || "Mappa"}
              className="w-full"
            />
          ) : (
            <div className="flex items-center justify-center bg-neutral-100 text-neutral-500" style={{ height: block.props.height || 400 }}>
              <p className="text-sm">Inserisci l&apos;URL embed di Google Maps</p>
            </div>
          )}
        </div>
      );

    case "heroCarousel":
      return (
        <HeroCarouselBlock
          mode={block.props.mode}
          variant={block.props.variant}
          showApertura={block.props.showApertura}
          aperturaPosition={block.props.aperturaPosition}
          maxEventi={block.props.maxEventi}
          maxApprofondimentiPerCat={block.props.maxApprofondimentiPerCat}
          manualItems={block.props.manualItems}
          aperturaTitle={block.props.aperturaTitle}
          aperturaSubtitle={block.props.aperturaSubtitle}
          aperturaCta={block.props.aperturaCta}
          aperturaCtaUrl={block.props.aperturaCtaUrl}
          aperturaImage={block.props.aperturaImage}
          aperturaMedia={block.props.aperturaMedia}
          eventoLayout={block.props.eventoLayout}
        />
      );

    case "eventsGrid":
      return (
        <EventsGridBlock
          title={block.props.title}
          maxItems={block.props.maxItems}
          showArchiveLink={block.props.showArchiveLink}
          archiveLinkUrl={block.props.archiveLinkUrl}
          archiveLinkText={block.props.archiveLinkText}
          className={block.props.className}
        />
      );

    case "eventiEsterni":
      return (
        <EventiEsterniBlock
          title={block.props.title}
          maxItems={block.props.maxItems}
          showArchiveLink={block.props.showArchiveLink}
          archiveLinkUrl={block.props.archiveLinkUrl}
          archiveLinkText={block.props.archiveLinkText}
          className={block.props.className}
        />
      );

    case "eventoPromo":
      return (
        <EventoPromoBlock
          kind={block.props.kind}
          slug={block.props.slug}
          heading={block.props.heading}
          className={block.props.className}
        />
      );

    case "youtubeGallery": {
      const videos = block.props.videos ?? [];
      return (
        <section className={block.props.className || ""}>
          <div className="max-w-7xl mx-auto px-4 sm:px-8 py-16">
            <ScrollReveal>
              <div className="flex items-end justify-between mb-10">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] uppercase tracking-wide">
                    {block.props.title}
                  </h2>
                  <div className="mt-3 h-[3px] w-16 bg-[#4a90c4] rounded-full" />
                </div>
                {block.props.channelUrl && (
                  <a
                    href={block.props.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-[#4a90c4] hover:text-[#1a3a5c] transition-colors uppercase tracking-wide"
                  >
                    Canale YouTube &rarr;
                  </a>
                )}
              </div>
            </ScrollReveal>
            <ScrollReveal delay={100}>
              <div className={`grid gap-6 ${videos.length === 1 ? "grid-cols-1 max-w-3xl mx-auto" : "grid-cols-1 lg:grid-cols-2"}`}>
                {videos.map((v, i) => {
                  const embedUrl = getYouTubeEmbedUrl(v.url);
                  if (!embedUrl) return null;
                  return (
                    <div key={i} className="relative w-full pb-[56.25%] bg-black rounded-xl overflow-hidden shadow-lg">
                      {/* Perf-FIX (Lighthouse "Riduci JS inutilizzato" ~1500 KiB):
                          pre-fix questo era un <iframe src=embedUrl loading=lazy>
                          ma "loading=lazy" su iframe e' best-effort e i browser
                          la onorano solo per iframe OFF-SCREEN. Se due video sono
                          above-the-fold (caso tipico: youtubeGallery in home),
                          montano subito → 770 KiB di JS YouTube per iframe.
                          YouTubeFacade rende prima la thumbnail (18 KiB cached)
                          + bottone play, monta l'iframe solo al click utente. */}
                      <YouTubeFacade
                        embedUrl={embedUrl}
                        thumbnailSourceUrl={v.url}
                        title={v.title || `Video ${i + 1}`}
                        thumbnailSizes={videos.length === 1 ? "(min-width: 768px) 768px, 100vw" : "(min-width: 1024px) 50vw, 100vw"}
                      />
                    </div>
                  );
                })}
              </div>
              {block.props.channelUrl && block.props.channelLabel && (
                <div className="mt-6 text-center">
                  <a
                    href={block.props.channelUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-semibold text-[#4a90c4] hover:text-[#1a3a5c] transition-colors"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                    {block.props.channelLabel}
                  </a>
                </div>
              )}
            </ScrollReveal>
          </div>
        </section>
      );
    }

    case "donationBanner":
      return (
        <section className={`relative overflow-hidden ${block.props.className || ""}`} style={{ backgroundColor: block.props.bgColor || "#1a3a5c" }}>
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23ffffff' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
            }}
          />
          <ScrollReveal direction="none">
            <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-12 sm:py-16 flex flex-col sm:flex-row items-center gap-6 sm:gap-10">
              {block.props.logoUrl && (
                <div className="bg-white rounded-xl p-2.5 shrink-0">
                  {/* Perf: logo donationBanner — dim fissi 120x80 (h-16/sm:h-20 ~64-80px) */}
                  <Image
                    src={block.props.logoUrl}
                    alt=""
                    width={120}
                    height={80}
                    className="h-16 sm:h-20 w-auto"
                  />
                </div>
              )}
              <div className="flex-1 min-w-0 text-center sm:text-left">
                <h2 className="text-xl sm:text-2xl font-bold text-white leading-snug whitespace-pre-line">
                  {block.props.title}
                </h2>
                <p className="text-white/80 text-lg sm:text-xl font-extrabold tracking-wider font-mono mt-2">
                  C.F. {block.props.codiceFiscale}
                </p>
              </div>
              <a
                href={block.props.ctaUrl}
                className="shrink-0 bg-white text-[#1a3a5c] font-bold px-6 py-3 rounded-lg hover:bg-neutral-100 transition-colors text-sm uppercase tracking-wider animate-pulse-glow"
              >
                {block.props.ctaText}
              </a>
            </div>
          </ScrollReveal>
        </section>
      );

    case "approfondimentiGrid":
      return (
        <ApprofondimentiGridBlock
          title={block.props.title}
          maxItems={block.props.maxItems}
          columns={block.props.columns}
          showArchiveLink={block.props.showArchiveLink}
          archiveLinkUrl={block.props.archiveLinkUrl}
          archiveLinkText={block.props.archiveLinkText}
          className={block.props.className}
        />
      );

    case "socialCta": {
      const links = block.props.links ?? [];
      return (
        <section
          className={`text-white relative overflow-hidden ${block.props.className || ""}`}
          style={{
            background: `linear-gradient(to bottom right, ${block.props.bgGradientFrom || "#4a90c4"}, ${block.props.bgGradientTo || "#2a5a8c"})`,
          }}
        >
          <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full bg-white/5 pointer-events-none" />
          <div className="absolute -bottom-16 -left-16 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
          <ScrollReveal direction="none">
            <div className="relative z-10 max-w-4xl mx-auto px-4 sm:px-8 py-14 sm:py-20 text-center">
              <h2 className="text-2xl sm:text-3xl font-bold mb-3">{block.props.title}</h2>
              {block.props.description && (
                <p className="text-white/85 text-lg mb-8 max-w-2xl mx-auto">
                  {block.props.description}
                </p>
              )}
              <div className="flex flex-col sm:flex-row gap-3 justify-center items-center">
                {links.map((link, i) => {
                  const isPrimary = i === 0;
                  return (
                    <a
                      key={i}
                      href={link.url}
                      target={link.url.startsWith("http") ? "_blank" : undefined}
                      rel={link.url.startsWith("http") ? "noopener noreferrer" : undefined}
                      className={`inline-flex items-center gap-2 font-bold px-6 py-3 rounded-lg text-sm uppercase tracking-wider shadow-lg transition-colors ${
                        isPrimary
                          ? "bg-white text-[#1a3a5c] hover:bg-neutral-100"
                          : "bg-white/15 border border-white/30 text-white hover:bg-white/25"
                      }`}
                    >
                      <SocialIcon type={link.type} />
                      {link.label}
                    </a>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>
        </section>
      );
    }

    case "speakersCloud":
      return (
        <SpeakersCloudBlock
          title={block.props.title}
          variant={block.props.variant}
          compactMaxHeight={block.props.compactMaxHeight}
          showArchiveLink={block.props.showArchiveLink}
          archiveLinkUrl={block.props.archiveLinkUrl}
          className={block.props.className}
        />
      );

    case "mediaStrip":
      return (
        <MediaStripBlock
          title={block.props.title}
          subtitle={block.props.subtitle}
          items={block.props.items}
          layout={block.props.layout}
          columns={block.props.columns}
          bgColor={block.props.bgColor}
          className={block.props.className}
        />
      );

    case "imageGallery":
      return <ImageGalleryBlock {...block.props} />;

    case "videoGallery":
      return <VideoGalleryBlock {...block.props} />;

    case "audioGallery":
      return <AudioGalleryBlock {...block.props} />;

    case "quoteGallery":
      return <QuoteGalleryBlock {...block.props} />;

    case "podcast": {
      const p = block.props;
      const providerLabel =
        ({ amazon: "Amazon Music", spotify: "Spotify", apple: "Apple Podcasts", youtube: "YouTube", other: "" } as const)[
          p.provider || "other"
        ] || "";
      const podcastLd = {
        "@context": "https://schema.org",
        "@type": "PodcastEpisode",
        name: p.title,
        ...(p.description ? { description: p.description } : {}),
        ...(p.listenUrl ? { url: p.listenUrl } : {}),
        ...(p.coverUrl ? { image: p.coverUrl } : {}),
        ...(p.datePublished ? { datePublished: p.datePublished } : {}),
        ...(p.listenUrl
          ? { associatedMedia: { "@type": "MediaObject", contentUrl: p.listenUrl } }
          : {}),
        ...(p.showName ? { partOfSeries: { "@type": "PodcastSeries", name: p.showName } } : {}),
      };
      return (
        <section className={`my-8 ${p.className || ""}`}>
          <div className="flex flex-col sm:flex-row gap-5 items-start bg-white rounded-2xl border border-neutral-200 shadow-sm p-5">
            {p.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={p.coverUrl}
                alt={p.title}
                loading="lazy"
                className="w-full sm:w-40 h-40 object-cover rounded-xl shrink-0"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              {p.showName ? (
                <p className="text-xs font-semibold uppercase tracking-wide text-[#4a90c4]">🎙️ {p.showName}</p>
              ) : null}
              <h3 className="text-lg font-bold text-[#1a3a5c] mt-1">{p.title}</h3>
              {p.duration ? <p className="text-xs text-neutral-500 mt-0.5">{p.duration}</p> : null}
              {p.description ? (
                <p className="text-sm text-neutral-600 mt-2 leading-relaxed">{p.description}</p>
              ) : null}
              {p.listenUrl ? (
                <a
                  href={p.listenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-3 bg-[#1a3a5c] text-white text-sm font-semibold px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors"
                >
                  ▶ Ascolta{providerLabel ? ` su ${providerLabel}` : ""}
                </a>
              ) : null}
            </div>
          </div>
          {p.embedUrl ? (
            <div className="mt-3">
              <iframe
                src={p.embedUrl}
                title={p.title}
                width="100%"
                height={232}
                loading="lazy"
                frameBorder={0}
                allow="encrypted-media; clipboard-write"
                className="rounded-xl"
              />
            </div>
          ) : null}
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(podcastLd) }} />
        </section>
      );
    }

    case "homeBlockRef":
      return (
        <HomeBlockRefRenderer
          homeBlockId={block.props.homeBlockId}
          className={block.props.className}
        />
      );

    default:
      return null;
  }
}

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/,
  );
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : null;
}

function SocialIcon({ type }: { type: string }) {
  switch (type) {
    case "facebook":
      return (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      );
    case "youtube":
      return (
        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case "email":
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      );
    default:
      return (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
      );
  }
}

