/**
 * Helper centralizzato per la generazione di Open Graph card immagini
 * via {@link ImageResponse} di {@code next/og} (Satori-based).
 *
 * <p>Restituisce JSX gia' "Satori-friendly" che le pagine
 * {@code opengraph-image.tsx} di Next.js usano per emettere un PNG
 * 1200x630 (formato canonical OG/Twitter). Ogni card ha:</p>
 * <ul>
 *   <li>brand bar in alto con logo + nome centro</li>
 *   <li>titolo della pagina (testo grande, max 3 righe con ellipsis)</li>
 *   <li>sottotitolo opzionale (data + luogo per eventi; autori + fonte per articoli)</li>
 *   <li>color stripe in basso che varia col tipo di contenuto
 *       (blu = generico, ambra = articolo, verde = evento, viola = video)</li>
 * </ul>
 *
 * <p>Limitazioni Satori: no CSS esterno, no Tailwind, solo subset
 * di flexbox/inline styles. Tutti i font sono Inter (caricati dal CDN
 * Google Fonts che Next OG sa proxare).</p>
 */

import type { ReactElement } from "react";

/** Dimensioni canonical OG (1200x630 = ratio 1.91:1 raccomandato). */
export const OG_SIZE = { width: 1200, height: 630 } as const;
export const OG_CONTENT_TYPE = "image/png" as const;

/** Palette accent per tipo di contenuto. */
const ACCENTS = {
  default:    { bar: "#4a90c4", text: "#1a3a5c", label: "" },
  evento:     { bar: "#059669", text: "#064e3b", label: "Evento" },
  articolo:   { bar: "#d97706", text: "#78350f", label: "Approfondimento" },
  video:      { bar: "#dc2626", text: "#7f1d1d", label: "Video" },
} as const;

export type OgKind = keyof typeof ACCENTS;

export interface OgCardProps {
  /** Titolo principale — wrap automatico con line-clamp css. */
  title: string;
  /** Riga sotto il titolo (data + luogo, autori, ecc.) — max 1 riga. */
  subtitle?: string;
  /** Tag accent (cambia color stripe + label superiore). */
  kind?: OgKind;
  /** URL assoluta del logo (default: /logo.png sul base URL). */
  logoUrl?: string;
  /**
   * URL assoluta di un'immagine di sfondo (foto evento, hero articolo).
   * Quando presente, viene sfumata con overlay scuro per leggibilita' del testo.
   */
  bgImageUrl?: string;
  /** Nome mostrato sulla card; se manca, quello del sito storico. */
  brand?: string;
  /** Riga sotto il nome; se manca con un brand proprio, non compare. */
  brandLocation?: string;
}

/** Branding fisso al footer della card. */
const BRAND_LABEL_STORICO = "Centro Culturale Blaise Pascal";
const BRAND_LOCATION_STORICO = "Reggio Emilia · dal 1986";

/**
 * Costruisce il JSX della card OG. Da usare come {@code element} del
 * {@code new ImageResponse(element, OG_SIZE)} nelle route
 * {@code opengraph-image.tsx} delle pagine.
 */
export function ogCard({
  title,
  subtitle,
  kind = "default",
  logoUrl,
  bgImageUrl,
  brand,
  brandLocation,
}: OgCardProps): ReactElement {
  const accent = ACCENTS[kind];
  const BRAND_LABEL = brand || BRAND_LABEL_STORICO;
  const BRAND_LOCATION = brand ? brandLocation ?? "" : BRAND_LOCATION_STORICO;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        position: "relative",
        background: bgImageUrl ? "#0f1f33" : "#ffffff",
        fontFamily: "Inter",
      }}
    >
      {/* Background image (se presente) con overlay scuro */}
      {bgImageUrl && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bgImageUrl}
            alt=""
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
              opacity: 0.35,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background:
                "linear-gradient(180deg, rgba(15,31,51,0.55) 0%, rgba(15,31,51,0.92) 100%)",
            }}
          />
        </>
      )}

      {/* Top bar — kind label */}
      <div
        style={{
          display: "flex",
          padding: "32px 56px 0 56px",
          fontSize: 22,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.15em",
          color: bgImageUrl ? "#ffffff" : accent.text,
          zIndex: 2,
        }}
      >
        {accent.label || BRAND_LABEL}
      </div>

      {/* Main title block — flex spacer per centrare verticalmente */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 56px",
          zIndex: 2,
        }}
      >
        <div
          style={{
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
            fontSize: 64,
            fontWeight: 900,
            lineHeight: 1.1,
            color: bgImageUrl ? "#ffffff" : "#1a3a5c",
          }}
        >
          {title}
        </div>
        {subtitle && (
          <div
            style={{
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
              overflow: "hidden",
              marginTop: 24,
              fontSize: 28,
              fontWeight: 500,
              lineHeight: 1.3,
              color: bgImageUrl ? "rgba(255,255,255,0.85)" : "#475569",
            }}
          >
            {subtitle}
          </div>
        )}
      </div>

      {/* Bottom branding — logo + nome + città */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 20,
          padding: "0 56px 32px 56px",
          zIndex: 2,
        }}
      >
        {logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl}
            alt=""
            width={64}
            height={64}
            style={{
              borderRadius: 8,
              background: "#ffffff",
              padding: 4,
              objectFit: "contain",
            }}
          />
        )}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            color: bgImageUrl ? "#ffffff" : "#1a3a5c",
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 700 }}>{BRAND_LABEL}</div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 500,
              color: bgImageUrl ? "rgba(255,255,255,0.7)" : "#64748b",
            }}
          >
            {BRAND_LOCATION}
          </div>
        </div>
      </div>

      {/* Color accent stripe in fondo */}
      <div
        style={{
          width: "100%",
          height: 12,
          background: accent.bar,
          zIndex: 2,
        }}
      />
    </div>
  );
}

/**
 * Marchio da mettere sulle card: sul sito storico logo e nome di sempre, sugli altri
 * il nome del sito e nessun logo altrui.
 */
export async function marchioOg(baseUrl: string): Promise<Pick<OgCardProps, "logoUrl" | "brand" | "brandLocation">> {
  const { getSiteProfile } = await import("@/lib/site");
  const { themeOf } = await import("@/lib/theme");
  try {
    const site = await getSiteProfile();
    if (themeOf(site) !== "default") return { brand: site.name || "", brandLocation: site.description || "" };
  } catch {
    // profilo non leggibile: si resta sul marchio storico
  }
  return { logoUrl: `${baseUrl}/logo.png` };
}
