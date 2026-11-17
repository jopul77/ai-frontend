/**
 * Open Graph image dinamica per /approfondimenti/[slug].
 *
 * <p>Stessa pipeline degli eventi (vedi
 * {@code app/eventi/[slug]/opengraph-image.tsx}) ma kind="articolo"
 * → stripe ambra + label "Approfondimento" in alto.</p>
 */

import { ImageResponse } from "next/og";
import { api } from "@/lib/api";
import { resolveMediaUrl } from "@/lib/media-url";
import { ogCard, OG_SIZE, OG_CONTENT_TYPE } from "@/lib/og-image";

export const alt = "Approfondimento — Centro Culturale Blaise Pascal";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const revalidate = 3600;

export default async function Image({ params }: { params: { slug: string } }) {
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://ccpascal.it";

  let item;
  try {
    item = await api.approfondimenti.bySlug(params.slug);
  } catch {
    return new ImageResponse(
      ogCard({
        title: "Approfondimento",
        kind: "articolo",
        logoUrl: `${baseUrl}/logo.png`,
      }),
      size,
    );
  }

  // Sottotitolo: autori + fonte (se diversi dalla testata madre)
  const authorPart = item.autori && item.autori.length > 0
    ? item.autori.join(", ")
    : "";
  const sourcePart = item.fonte ? `· ${item.fonte}` : "";
  const subtitle = `${authorPart} ${sourcePart}`.trim();

  // Background: heroImage > immagine > screenshot. Same fallback chain del dettaglio page.
  const bgImageRaw = resolveMediaUrl(item.heroImage ?? item.immagine ?? item.screenshot);
  const bgImageUrl = bgImageRaw
    ? bgImageRaw.startsWith("http") ? bgImageRaw : `${baseUrl}${bgImageRaw}`
    : undefined;

  return new ImageResponse(
    ogCard({
      title: item.titolo,
      subtitle: subtitle || undefined,
      kind: "articolo",
      logoUrl: `${baseUrl}/logo.png`,
      bgImageUrl,
    }),
    size,
  );
}
