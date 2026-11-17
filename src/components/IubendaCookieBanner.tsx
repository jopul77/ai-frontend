/**
 * Iubenda Cookie Solution — banner GDPR cookie consent (embed widget).
 *
 * <p>Carica il widget embed ufficiale Iubenda
 * ({@code https://embeds.iubenda.com/widgets/<id>.js}): un singolo script
 * self-contained che porta con sé la configurazione (fatta lato Iubenda),
 * il banner di consenso e l'<b>autoblocking</b> degli script 3rd-party
 * (analytics, ads, pixel, embed marketing tipo Spotify/Amazon/YouTube) finché
 * l'utente non esprime l'opt-in → GDPR/ePrivacy compliant senza gestire il
 * consenso a mano.</p>
 *
 * <p><b>Server component</b>: lo script va nel {@code <head>} con strategy
 * "beforeInteractive" perché il blocking deve avvenire PRIMA che gli script
 * 3rd-party girino, altrimenti i cookie sono già stati settati.</p>
 *
 * <p><b>Env vars</b>:</p>
 * <ul>
 *   <li>{@code NEXT_PUBLIC_IUBENDA_EMBED_WIDGET_URL}: URL del widget embed.
 *       Default al widget di ccpascal.it. Override per cambiare account/policy
 *       senza toccare il codice.</li>
 *   <li>{@code NEXT_PUBLIC_IUBENDA_COOKIE_SOLUTION}: gate opzionale. Il banner
 *       è <b>attivo di default</b>; per disattivarlo impostare esplicitamente
 *       questa env a {@code "false"} (utile per build di test). Default-on
 *       evita di dover passare un build-arg NEXT_PUBLIC_* (che viene cotto a
 *       build-time) per attivarlo.</li>
 * </ul>
 */

import Script from "next/script";

export default async function IubendaCookieBanner() {
  // Default-ON: si disattiva SOLO con la env esplicitamente a "false".
  if (process.env.NEXT_PUBLIC_IUBENDA_COOKIE_SOLUTION === "false") return null;

  const widgetUrl =
    process.env.NEXT_PUBLIC_IUBENDA_EMBED_WIDGET_URL ||
    "https://embeds.iubenda.com/widgets/c4846499-4c19-44af-b120-fa1f60dbc7bb.js";

  return (
    <Script id="iubenda-embed-widget" src={widgetUrl} strategy="beforeInteractive" />
  );
}
