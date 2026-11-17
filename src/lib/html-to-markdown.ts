/**
 * Conversione HTML → Markdown minimal-purpose, ottimizzata per LLM
 * consumption (non per round-trip editing).
 *
 * <p>Strategia: pochi regex mirati che coprono i tag piu' frequenti nei
 * contenuti CMS migrati da WordPress (h1-h6, p, br, ul/ol/li, a, img,
 * strong/em, blockquote). Tag sconosciuti vengono strippati lasciando
 * solo il testo interno. Niente library esterna per evitare 50KB di
 * dipendenze su un caso d'uso semplice.</p>
 *
 * <p>Output target: i crawler LLM (ChatGPT Search, Perplexity, ecc.)
 * preferiscono markdown a HTML perche':</p>
 * <ul>
 *   <li>la struttura H1/H2/H3 e' immediatamente machine-readable</li>
 *   <li>niente noise di attributi (class, style, data-*)</li>
 *   <li>citazioni e link sono sintatticamente espliciti</li>
 *   <li>token-efficient: ~30% in meno di token rispetto allo stesso HTML</li>
 * </ul>
 */

export function htmlToMarkdown(html: string | null | undefined): string {
  if (!html) return "";
  let s = html;

  // Normalize whitespace / newline endings
  s = s.replace(/\r\n?/g, "\n");

  // Comments and scripts: strip via via
  s = s.replace(/<!--[\s\S]*?-->/g, "");
  s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  s = s.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");

  // Headings h1-h6 → "# ", "## ", ecc.
  for (let i = 1; i <= 6; i++) {
    const re = new RegExp(`<h${i}\\b[^>]*>([\\s\\S]*?)<\\/h${i}>`, "gi");
    s = s.replace(re, (_m, body: string) => `\n\n${"#".repeat(i)} ${stripTagsInline(body)}\n\n`);
  }

  // Block-level: <p> e <div> → doppio newline. <br> → singolo newline.
  s = s.replace(/<\/?p\b[^>]*>/gi, "\n\n");
  s = s.replace(/<\/?div\b[^>]*>/gi, "\n\n");
  s = s.replace(/<br\s*\/?>/gi, "\n");

  // Lists
  s = s.replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, (_m, body: string) => `- ${stripTagsInline(body).trim()}\n`);
  s = s.replace(/<\/?(ul|ol)\b[^>]*>/gi, "\n");

  // Blockquote → ">"
  s = s.replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_m, body: string) =>
    "\n\n" +
    stripTagsInline(body)
      .trim()
      .split("\n")
      .map((line) => `> ${line.trim()}`)
      .join("\n") +
    "\n\n",
  );

  // Bold/italic — preserviamo solo il testo (l'LLM coglie dal contesto)
  s = s.replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, body: string) => `**${stripTagsInline(body)}**`);
  s = s.replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_m, _t, body: string) => `*${stripTagsInline(body)}*`);

  // Links: <a href="X">text</a> → [text](X)
  s = s.replace(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi,
    (_m, href: string, body: string) => `[${stripTagsInline(body).trim()}](${href})`);

  // Images: <img src="X" alt="Y"> → ![Y](X)
  s = s.replace(/<img\b[^>]*src\s*=\s*["']([^"']+)["'][^>]*(?:alt\s*=\s*["']([^"']*)["'])?[^>]*\/?>/gi,
    (_m, src: string, alt: string = "") => `\n\n![${alt}](${src})\n\n`);

  // Strip tutti gli altri tag, ma preserva il loro testo interno
  s = s.replace(/<[^>]+>/g, "");

  // Decode entities basilari
  s = decodeEntities(s);

  // Collapse 3+ newline in 2; trim final
  s = s.replace(/\n{3,}/g, "\n\n").trim();

  return s;
}

/** Strip tag mantenendo solo il testo, per body inline (no markdown nested). */
function stripTagsInline(html: string): string {
  return decodeEntities(html.replace(/<[^>]+>/g, "").replace(/\s+/g, " "));
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&euro;/g, "€")
    .replace(/&copy;/g, "©")
    .replace(/&reg;/g, "®")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&hellip;/g, "…")
    .replace(/&laquo;/g, "«")
    .replace(/&raquo;/g, "»")
    // Numeric entity decimal: &#123;
    .replace(/&#(\d+);/g, (_m, n) => String.fromCodePoint(parseInt(n, 10)))
    // Numeric entity hex: &#x1F;
    .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCodePoint(parseInt(n, 16)));
}
