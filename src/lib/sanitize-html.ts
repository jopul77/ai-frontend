/**
 * Strips inline width/height from <img> tags, <iframe> tags, and common
 * WordPress/Elementor containers so CSS can control responsive sizing.
 */
export function makeImagesResponsive(html: string): string {
  // Remove width="..." and height="..." attributes from img tags
  let result = html.replace(
    /<img\b([^>]*?)>/gi,
    (match, attrs: string) => {
      const cleaned = attrs
        .replace(/\s+width\s*=\s*["'][^"']*["']/gi, "")
        .replace(/\s+height\s*=\s*["'][^"']*["']/gi, "")
        // Also strip inline style width/height
        .replace(
          /style\s*=\s*["']([^"']*)["']/gi,
          (styleMatch: string, styleContent: string) => {
            const cleanedStyle = styleContent
              .replace(/width\s*:\s*[^;]+;?/gi, "")
              .replace(/height\s*:\s*[^;]+;?/gi, "");
            return cleanedStyle.trim()
              ? `style="${cleanedStyle.trim()}"`
              : "";
          }
        );
      return `<img${cleaned}>`;
    }
  );

  // Strip fixed width/height from iframes (YouTube, Vimeo embeds)
  result = result.replace(
    /<iframe\b([^>]*?)>/gi,
    (match, attrs: string) => {
      const cleaned = attrs
        .replace(/\s+width\s*=\s*["'][^"']*["']/gi, "")
        .replace(/\s+height\s*=\s*["'][^"']*["']/gi, "");
      return `<iframe${cleaned} style="max-width:100%;width:100%;aspect-ratio:16/9">`;
    }
  );

  // Also strip width from .wp-caption divs
  result = result.replace(
    /(<div[^>]*class="[^"]*wp-caption[^"]*"[^>]*)style="[^"]*width\s*:\s*\d+px[^"]*"/gi,
    "$1"
  );

  // BUG-FIX evento-content-svg-blowup:
  //   Il contenuto WordPress legacy importato in {@code evento.contenuto}
  //   contiene SVG inline (frecce di navigazione, icone social del vecchio
  //   tema) con solo {@code viewBox} ma senza {@code width}/{@code height}
  //   esplicite. Renderizzati dentro {@code .prose max-w-none}, un SVG
  //   senza dimensioni esplicite default a 100% del container — risultato:
  //   una freccia chevron che occupa l'intera viewport sotto la galleria
  //   foto dell'evento.
  //
  //   Strippiamo width/height (potrebbero essere giganti tipo width="800")
  //   e iniettiamo uno style inline con cap a 1.5em — taglia ragionevole
  //   per un'icona inline nel body di un articolo. La regola CSS
  //   complementare in {@code globals.css} (.prose svg { max-width:1.5em })
  //   copre il caso in cui il sanitizer non venisse applicato.
  result = result.replace(
    /<svg\b([^>]*?)>/gi,
    (match: string, attrs: string) => {
      const cleaned = attrs
        .replace(/\s+width\s*=\s*["'][^"']*["']/gi, "")
        .replace(/\s+height\s*=\s*["'][^"']*["']/gi, "")
        .replace(
          /style\s*=\s*["']([^"']*)["']/gi,
          (_styleMatch: string, styleContent: string) => {
            const cleanedStyle = styleContent
              .replace(/width\s*:\s*[^;]+;?/gi, "")
              .replace(/height\s*:\s*[^;]+;?/gi, "");
            return cleanedStyle.trim()
              ? `style="${cleanedStyle.trim()}"`
              : "";
          }
        );
      return `<svg${cleaned} style="max-width:1.5em;max-height:1.5em;width:1em;height:1em;vertical-align:middle;display:inline-block">`;
    }
  );

  return result;
}
