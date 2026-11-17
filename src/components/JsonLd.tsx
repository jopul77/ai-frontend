/**
 * Server component che embedda un oggetto JSON-LD in
 * {@code <script type="application/ld+json">}.
 *
 * <p>Pattern minimale + safe-escape: serializziamo via {@link JSON.stringify}
 * e poi escappiamo {@code </} per evitare che un eventuale dato che
 * contiene la sequenza {@code </script>} chiuda lo script prematuramente
 * (vulnerabilita' XSS classica nei JSON-LD inline).</p>
 *
 * <p>Esempio uso:</p>
 * <pre>{@code
 * import JsonLd from "@/components/JsonLd";
 * import { buildEvent } from "@/lib/structured-data";
 *
 * export default function EventoPage(...) {
 *   return (
 *     <>
 *       <JsonLd data={buildEvent(evento)} />
 *       <article>...</article>
 *     </>
 *   );
 * }
 * }</pre>
 *
 * @param data oggetto JSON-LD gia' costruito (vedi
 *             {@code lib/structured-data.ts}). Puo' essere un singolo
 *             schema o un grafo con {@code "@graph": [...]}.
 * @param id   id opzionale dell'elemento script (utile per dedup o
 *             override in pagine con piu' JSON-LD blocks).
 */
export default function JsonLd({
  data,
  id,
}: {
  data: Record<string, unknown>;
  id?: string;
}) {
  // Anti-XSS: se un campo del payload contiene "</script>", senza escape
  // il browser chiuderebbe il tag e renderizzerebbe il resto come HTML.
  // Sostituendo "</" con "<\/" il browser non riconosce piu' il tag
  // closer ma il JSON resta valido (il backslash e' un escape JS no-op
  // dentro una stringa).
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      id={id}
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
