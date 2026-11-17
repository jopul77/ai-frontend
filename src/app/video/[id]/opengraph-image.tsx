/**
 * Open Graph image dinamica per /video/[id].
 *
 * <p>Diversamente da eventi/approfondimenti, qui il background image
 * e' GIA' una thumbnail (HQ default di YouTube), quindi possiamo
 * embeddarla direttamente come bgImage senza bisogno di fetch del
 * media backend.</p>
 *
 * <p>kind="video" → stripe rossa + label "Video" — coerente con il
 * branding YouTube.</p>
 */

import { ImageResponse } from "next/og";
import { fetchYouTubeChannelVideos } from "@/lib/youtube-rss";
import { ogCard, OG_SIZE, OG_CONTENT_TYPE } from "@/lib/og-image";

export const alt = "Video — Centro Culturale Blaise Pascal";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const revalidate = 3600;

function isValidYouTubeId(id: string): boolean {
  return /^[\w-]{11}$/.test(id);
}

export default async function Image({ params }: { params: { id: string } }) {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://ccpascal.it";

  const id = params.id;
  if (!isValidYouTubeId(id)) {
    return new ImageResponse(
      ogCard({
        title: "Video",
        kind: "video",
        logoUrl: `${baseUrl}/logo.png`,
      }),
      size,
    );
  }

  // Tentiamo di prendere il titolo/descrizione dal feed RSS del canale.
  // Se il video non e' tra gli ultimi 15 del feed (es. video vecchio),
  // mostriamo comunque la thumbnail YouTube che e' sempre disponibile
  // su URL pubblico stabile {@code https://i.ytimg.com/vi/{id}/hqdefault.jpg}.
  const channelId = process.env.YOUTUBE_CHANNEL_ID || "";
  const videos = await fetchYouTubeChannelVideos(channelId);
  const video = videos.find((v) => v.videoId === id);

  const title = video?.title || "Video del Centro Culturale Blaise Pascal";
  const dateStr = video?.publishedAt
    ? new Date(video.publishedAt).toLocaleDateString("it-IT", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
  const subtitle = dateStr || undefined;
  const thumbnailUrl = video?.thumbnailUrl || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

  return new ImageResponse(
    ogCard({
      title,
      subtitle,
      kind: "video",
      logoUrl: `${baseUrl}/logo.png`,
      bgImageUrl: thumbnailUrl,
    }),
    size,
  );
}
