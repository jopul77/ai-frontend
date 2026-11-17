/**
 * On-demand regenerator del sitemap.xml + robots.txt.
 *
 * <p>Strategia: il route handler {@code /sitemap.xml} ha
 * {@code revalidate = 3600} → Next.js rigenera la response ogni ora.
 * Questo endpoint forza l'invalidation immediata via
 * {@link revalidatePath}, cosi' la successiva GET su {@code /sitemap.xml}
 * ricostruisce tutto da capo (re-fetch eventi, approfondimenti, post,
 * pagine, feed YouTube).</p>
 *
 * <h3>Auth — due path</h3>
 * <ol>
 *   <li><b>Admin session</b>: l'utente loggato come admin clicca il
 *       bottone in {@code /admin/youtube} → la richiesta porta dietro il
 *       cookie next-auth → autorizzato.</li>
 *   <li><b>Secret query param / header</b>: per cron esterni
 *       (cron-job.org, GitHub Actions, cron sidecar Docker, ecc.) — si
 *       confronta {@code ?secret=} con {@code process.env.SITEMAP_REGENERATE_SECRET}.
 *       Se la env e' vuota, l'unico path valido e' la session admin.</li>
 * </ol>
 *
 * <h3>GET e POST entrambi supportati</h3>
 * <p>Molti scheduler (cron-job.org, GitHub Actions schedule) inviano GET
 * di default. Accettiamo entrambi i metodi per non costringere l'utente
 * a configurare custom HTTP methods.</p>
 */

import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import type { NextRequest } from "next/server";

// In-memory tracking dell'ultima rigenerazione — sopravvive finche' il
// processo Next.js e' up. Non e' persistente fra restart/redeploy ma e'
// sufficiente per la UI admin (informational only).
let lastRegeneratedAt: string | null = null;
let lastTriggeredBy: "admin" | "cron" | null = null;
let totalRegenerations = 0;

async function handleRegenerate(req: NextRequest): Promise<Response> {
  // 1) Verifica auth: admin session OPPURE secret valido
  const session = await auth().catch(() => null);
  const isAdmin = !!session?.user;

  const url = new URL(req.url);
  const providedSecret =
    url.searchParams.get("secret") ||
    req.headers.get("x-sitemap-secret") ||
    "";
  const envSecret = process.env.SITEMAP_REGENERATE_SECRET?.trim() || "";
  const secretValid = envSecret.length > 0 && providedSecret === envSecret;

  if (!isAdmin && !secretValid) {
    return Response.json(
      {
        error: "Unauthorized",
        hint: envSecret
          ? "Login as admin or provide ?secret=... matching SITEMAP_REGENERATE_SECRET"
          : "Login as admin (SITEMAP_REGENERATE_SECRET env var not set, cron access disabled)",
      },
      { status: 401 },
    );
  }

  // 2) Invalida le cache. revalidatePath e' atomico, quindi anche se
  //    arrivassero piu' POST simultanei l'invalidation e' idempotente.
  try {
    revalidatePath("/sitemap.xml");
    revalidatePath("/robots.txt");
  } catch (e) {
    return Response.json(
      {
        error: "Failed to invalidate cache",
        detail: e instanceof Error ? e.message : String(e),
      },
      { status: 500 },
    );
  }

  // 3) Aggiorna stato in-memory (sara' restituito dal GET diagnostico
  //    + visibile sulla UI admin dopo il prossimo refresh).
  lastRegeneratedAt = new Date().toISOString();
  lastTriggeredBy = isAdmin ? "admin" : "cron";
  totalRegenerations += 1;

  return Response.json(
    {
      success: true,
      regeneratedAt: lastRegeneratedAt,
      triggeredBy: lastTriggeredBy,
      totalSinceBoot: totalRegenerations,
      message:
        "Cache invalidata. La prossima GET su /sitemap.xml ricostruira' tutto da zero.",
      hint: "Apri /sitemap.xml in una nuova tab per verificare. La prima request potra' essere un po' piu' lenta (~2-5s) perche' rifa i fetch a backend e YouTube.",
    },
    { status: 200 },
  );
}

export async function POST(req: NextRequest) {
  return handleRegenerate(req);
}

export async function GET(req: NextRequest) {
  // GET supportato per scheduler che non sanno fare POST (cron-job.org
  // free tier supporta solo GET, alcuni webhook tester idem).
  return handleRegenerate(req);
}

/**
 * Endpoint diagnostico: ritorna lo stato della rigenerazione senza
 * forzarne una nuova. Usabile da monitor esterni per controllare che
 * il cron stia girando regolarmente.
 *
 * Risponde sempre 200 (anche se nessuno status diponibile): la UI lo
 * usa per popolare il pannello "ultima rigenerazione". No auth required.
 */
export async function HEAD() {
  return new Response(null, {
    status: 200,
    headers: {
      "X-Last-Regenerated-At": lastRegeneratedAt ?? "never",
      "X-Last-Triggered-By": lastTriggeredBy ?? "n/a",
      "X-Total-Regenerations": String(totalRegenerations),
    },
  });
}
