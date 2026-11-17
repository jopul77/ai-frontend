/**
 * Landing page per un singolo video YouTube del canale Centro Culturale.
 *
 * <p>Esiste principalmente per soddisfare il requisito Google Video Sitemap
 * "video sitemap content should be located on the same domain": le entry
 * {@code <video:video>} del sitemap (vedi {@code app/sitemap.xml/route.ts})
 * referenziano questa pagina come {@code <loc>} in modo che Google possa
 * indicizzarle. Senza questa rotta, le entry video del feed YouTube
 * darebbero soft-404 e Search Console le scarterebbe.</p>
 *
 * <p>La pagina e' minimale: embed YouTube responsive + titolo + descrizione
 * + link al canale. Niente fetch al backend, niente database — solo
 * lookup nel feed RSS del canale per ricavare i metadata.</p>
 *
 * <p>{@code id} = video ID YouTube (formato 11 char). Se non e' tra i video
 * recenti del canale, mostriamo comunque l'embed con metadata minimali
 * (il video potrebbe essere piu' vecchio del feed, che e' cap-ato a 15).</p>
 */

import { fetchYouTubeChannelVideos } from "@/lib/youtube-rss";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import JsonLd from "@/components/JsonLd";
import { buildVideoObject, buildBreadcrumbList } from "@/lib/structured-data";

export const revalidate = 3600; // 1h — i metadata video non cambiano spesso

interface PageProps {
  params: Promise<{ id: string }>;
}

/** Validazione minima dell'ID video YouTube (11 char alfanumerici/underscore/dash). */
function isValidYouTubeId(id: string): boolean {
  return /^[\w-]{11}$/.test(id);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidYouTubeId(id)) {
    return { title: "Video non trovato" };
  }
  const channelId = process.env.YOUTUBE_CHANNEL_ID || "";
  const videos = await fetchYouTubeChannelVideos(channelId);
  const video = videos.find((v) => v.videoId === id);
  const title = video?.title || "Video del Centro Culturale Blaise Pascal";
  const description =
    video?.description?.slice(0, 200) ||
    "Video pubblicato sul canale YouTube del Centro Culturale Blaise Pascal di Reggio Emilia.";
  const thumbnail =
    video?.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  return {
    title,
    description,
    alternates: { canonical: `/video/${id}` },
    openGraph: {
      title,
      description,
      type: "video.other",
      images: [{ url: thumbnail }],
      videos: [{ url: `https://www.youtube.com/embed/${id}` }],
    },
    twitter: {
      card: "player",
      title,
      description,
      images: [thumbnail],
    },
  };
}

export default async function VideoPage({ params }: Readonly<PageProps>) {
  const { id } = await params;
  if (!isValidYouTubeId(id)) {
    notFound();
  }
  const channelId = process.env.YOUTUBE_CHANNEL_ID || "";
  const videos = await fetchYouTubeChannelVideos(channelId);
  const video = videos.find((v) => v.videoId === id);

  const title = video?.title || "Video del Centro Culturale Blaise Pascal";
  const description = video?.description || "";
  const publishedAt = video?.publishedAt;
  const channelUrl = channelId
    ? `https://www.youtube.com/channel/${channelId}`
    : "https://www.youtube.com/";

  // SEO / GEO — schema.org/VideoObject + BreadcrumbList JSON-LD.
  //   Da' a Google il rich video preview e agli LLM (ChatGPT Search,
  //   Perplexity, Claude, Gemini) i metadata strutturati del video
  //   YouTube — thumbnail, embed, contentUrl, uploadDate — cosi' che
  //   possano citarlo direttamente nelle risposte ai loro utenti.
  const videoLd = buildVideoObject({
    videoId: id,
    title,
    description,
    thumbnailUrl: video?.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
    embedUrl: video?.embedUrl || `https://www.youtube.com/embed/${id}`,
    watchUrl: video?.watchUrl || `https://www.youtube.com/watch?v=${id}`,
    uploadDate: publishedAt,
  });
  const breadcrumbLd = buildBreadcrumbList([
    { name: "Home", url: "/" },
    { name: "Video", url: "/video" },
    { name: title, url: `/video/${id}` },
  ]);

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <JsonLd data={videoLd} id="ld-video" />
      <JsonLd data={breadcrumbLd} id="ld-video-breadcrumb" />
      <nav className="text-xs text-neutral-500">
        <a href="/" className="hover:text-[#1a3a5c]">Home</a>
        <span className="mx-1.5">/</span>
        <span>Video</span>
      </nav>

      <h1 className="text-2xl sm:text-3xl font-bold text-[#1a3a5c] leading-tight">
        {title}
      </h1>

      {publishedAt && (
        <p className="text-xs text-neutral-500">
          Pubblicato il{" "}
          {new Date(publishedAt).toLocaleDateString("it-IT", {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      )}

      <div className="aspect-video rounded-xl overflow-hidden shadow-lg bg-black">
        {/* BP-FIX (Lighthouse cookie 3rd-party): youtube-nocookie.com NON setta
            cookie YSC/VISITOR_INFO1_LIVE/__Secure-YNID prima del play. */}
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}`}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="w-full h-full border-0"
        />
      </div>

      {description && (
        <div className="prose prose-neutral max-w-none text-sm whitespace-pre-line">
          {description}
        </div>
      )}

      <div className="pt-6 border-t border-neutral-200 flex flex-wrap gap-3 text-sm">
        <a
          href={`https://www.youtube.com/watch?v=${id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg font-medium hover:bg-red-700 transition-colors"
        >
          <span aria-hidden>▶</span>{" "}
          Apri su YouTube
        </a>
        <a
          href={channelUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 border border-neutral-300 text-neutral-700 px-4 py-2 rounded-lg font-medium hover:bg-neutral-50 transition-colors"
        >
          Iscriviti al canale
        </a>
      </div>
    </div>
  );
}
