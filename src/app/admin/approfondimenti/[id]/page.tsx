import { redirect } from "next/navigation";

/**
 * Redirect di compatibilità.
 *
 * Il bot WhatsApp (WhatsAppOutboundService.buildMessage nel backend) in alcune
 * versioni invia link nella forma:
 *     https://ccpascal.cloud/admin/approfondimenti/{slug}
 * senza il suffisso "/edit". Senza questa pagina l'utente finirebbe su un 404
 * (vedi screenshot segnalato il 2026-04-19).
 *
 * Qui intercettiamo la rotta e inoltriamo a /admin/approfondimenti/{id|slug}/edit,
 * che già sa risolvere sia ID numerici sia slug (vedi ./edit/page.tsx).
 */
export default async function AdminApprofondimentoRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/admin/approfondimenti/${encodeURIComponent(id)}/edit`);
}

