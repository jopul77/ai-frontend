/**
 * Endpoint che espone la chiave IndexNow per la verifica di possesso del
 * dominio (vedi <a href="https://www.indexnow.org/documentation">spec</a>).
 *
 * <p>Bing/Yandex/DuckDuckGo controllano che il dominio host la stessa key
 * inviata nelle richieste IndexNow, scaricando un file a
 * {@code https://{host}/{key}.txt}. Per non dover ricommittare il file ad
 * ogni rotazione della key, lo serviamo dinamicamente.</p>
 *
 * <p><strong>Routing</strong>: usiamo un path "statico-like" alternativo —
 * {@code /indexnow-key.txt} — che il frontend rewrite al fly nel
 * {@code {KEY}.txt} atteso da IndexNow. NON e' la URL canonica IndexNow:
 * il backend Quarkus dichiara {@code keyLocation} = quel path piu' la key,
 * quindi serve un secondo rewrite (vedi {@code next.config.mjs} per il
 * rewrite {@code /:key.txt → /indexnow-key.txt?key=:key} se preferisci
 * questa via). In alternativa servi un file statico {@code /public/{KEY}.txt}
 * con dentro la KEY committed — soluzione static-only piu' semplice.</p>
 *
 * <p>Questa implementazione e' "una sola key". Se la rotation della key
 * diventa necessaria (es. compromessa), basta cambiare l'env var
 * {@code NEXT_PUBLIC_INDEXNOW_KEY} (frontend) +
 * {@code APP_INDEXNOW_KEY} (backend) sincronizzate e Bing aggiornera'
 * automaticamente entro pochi giorni.</p>
 */

export const revalidate = 3600;

export async function GET() {
  const key = process.env.NEXT_PUBLIC_INDEXNOW_KEY?.trim() || "";
  if (!key) {
    return new Response("IndexNow key not configured", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  // IndexNow spec: il body del file deve essere ESATTAMENTE la key, senza
  // newline finale, senza header, senza body wrapper.
  return new Response(key, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
}
