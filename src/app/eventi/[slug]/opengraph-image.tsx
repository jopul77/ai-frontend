/**
 * Open Graph image dinamica per /eventi/[slug].
 *
 * <p>Next.js 13+ App Router convention: questo file viene risolto come
 * og:image della route corrispondente. Generato runtime via
 * {@link ImageResponse} (Satori) → PNG 1200x630 cached per 1h.</p>
 *
 * <p>Layout: vedi {@code lib/og-image.tsx} per il template condiviso
 * (brand header + titolo evento + sottotitolo data/luogo + footer logo +
 * stripe verde "evento").</p>
 */

import { ImageResponse } from "next/og";
import { api } from "@/lib/api";
import { resolveImageUrl } from "@/lib/media-url";
import { ogCard, marchioOg, OG_SIZE, OG_CONTENT_TYPE } from "@/lib/og-image";

export const alt = "Anteprima della pagina";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  // In questa versione di Next i parametri arrivano come promessa: senza attenderla lo slug
  // resta vuoto e la card esce generica, senza titolo né commento.
  const { slug } = await params;
  // baseUrl per logo + foto evento — entrambi devono essere absolute URL,
  // Satori non risolve i path relativi.
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://ccpascal.it";
  const marchio = await marchioOg(baseUrl);

  let evento;
  try {
    evento = await api.eventi.bySlug(slug);
  } catch {
    // Fallback graceful: card generica con solo branding
    return new ImageResponse(
      ogCard({
        title: "Evento",
        kind: "evento",
        ...marchio,
      }),
      size,
    );
  }

  // Sottotitolo: data formattata (it-IT) + luogo se presente
  const dateStr = evento.data
    ? new Date(evento.data).toLocaleDateString("it-IT", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "";
  const subtitle = [dateStr, evento.luogo].filter(Boolean).join(" · ");

  // Background image: foto evento (preferita) o volantino (se immagine)
  const bgImageRaw = resolveImageUrl(evento.foto) || resolveImageUrl(evento.volantino);
  // Satori richiede URL assolute — i path tipo /api/media/123 li tradurre
  // automaticamente nel base del request, ma per sicurezza li forziamo.
  const bgImageUrl = bgImageRaw
    ? bgImageRaw.startsWith("http") ? bgImageRaw : `${baseUrl}${bgImageRaw}`
    : undefined;

  return new ImageResponse(
    ogCard({
      title: evento.titolo,
      subtitle,
      kind: "evento",
      ...marchio,
      bgImageUrl,
    }),
    size,
  );
}
