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
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ogCard, ogCommento, CARATTERI_COMMENTO, marchioOg, OG_SIZE, OG_CONTENT_TYPE } from "@/lib/og-image";

/** Caratteri del tema per la card del commento; se un file manca la card esce col carattere di riserva. */
async function caratteriCommento() {
  try {
    return await Promise.all(CARATTERI_COMMENTO.map(async (c) => ({
      name: c.name,
      data: await readFile(join(process.cwd(), "public", "tema-consigliere", "caratteri", c.file)),
      weight: c.weight,
      style: "normal" as const,
    })));
  } catch {
    return undefined;
  }
}

export const alt = "Anteprima della pagina";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;
export const revalidate = 3600;

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  // In questa versione di Next i parametri arrivano come promessa: senza attenderla lo slug
  // resta vuoto e la card esce generica, senza titolo né commento.
  const { slug } = await params;
  const baseUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ||
    "https://ccpascal.it";
  const marchio = await marchioOg(baseUrl);

  let item;
  try {
    item = await api.approfondimenti.bySlug(slug);
  } catch {
    return new ImageResponse(
      ogCard({
        title: "Approfondimento",
        kind: "articolo",
        ...marchio,
      }),
      size,
    );
  }

  // Sugli altri siti il testo della news è il commento di chi la pubblica: la card lo mette
  // in primo piano, con sotto la notizia a cui si riferisce.
  if (marchio.brand) {
    const commento = (item.contenuto ?? "").replaceAll(/<[^>]+>/g, " ").replaceAll("&nbsp;", " ").replaceAll(/\s+/g, " ").trim();
    if (commento) {
      const fonts = await caratteriCommento();
      return new ImageResponse(
        ogCommento({
          commento,
          autore: marchio.brand.split(" ")[0],
          notizia: item.titolo,
          fonte: item.fonte || undefined,
          brand: marchio.brand,
        }),
        fonts ? { ...size, fonts } : size,
      );
    }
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
      ...marchio,
      bgImageUrl,
    }),
    size,
  );
}
