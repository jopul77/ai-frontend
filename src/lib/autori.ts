/**
 * Helper client-side per la gestione degli autori esterni.
 *
 * <p>Gli autori non sono entita' DB — sono stringhe libere nel campo
 * {@code autori} degli approfondimenti. Lo slug e' DERIVATO dal nome
 * deterministicamente. Questa funzione DEVE matchare esattamente il
 * {@code toSlug} dei service backend (Quarkus e Spring Boot) per
 * garantire round-trip:</p>
 *
 * <pre>
 *   frontend: slugifyAutore("Pierangelo Maurizio") → "pierangelo-maurizio"
 *   backend  /api/autori/pierangelo-maurizio → ritorna { nome: "Pierangelo Maurizio" }
 * </pre>
 *
 * <p><strong>Algoritmo</strong>:
 * <ol>
 *   <li>trim leading/trailing whitespace</li>
 *   <li>Unicode NFD normalize + strip combining diacritical marks
 *       (rimuove accenti: "è" → "e", "à" → "a", "ñ" → "n")</li>
 *   <li>lowercase</li>
 *   <li>any non-alphanumeric run → singolo "-"</li>
 *   <li>trim leading/trailing "-"</li>
 * </ol></p>
 *
 * <p>Identico a {@code com.pascal.cms.service.AutoreService.toSlug} (Quarkus)
 * e {@code ai.pascal.cms.application.services.seo.AutoreService.toSlug}
 * (Spring Boot). Qualunque cambiamento qui DEVE essere mirrorato a entrambi.</p>
 */
export function slugifyAutore(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "") // strip combining diacritics (range U+0300..U+036F)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
