import IubendaPolicyEmbed from "@/components/IubendaPolicyEmbed";
import type { Metadata } from "next";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Informativa sulla privacy del Centro Culturale Blaise Pascal APS — gestita tramite Iubenda.",
  alternates: { canonical: "/privacy" },
};

/**
 * Pagina pubblica /privacy: mostra l'informativa privacy ufficiale
 * gestita su Iubenda (policy ID configurabile via
 * NEXT_PUBLIC_IUBENDA_POLICY_ID, default 37648532).
 *
 * <p>Pre-fix la pagina renderizzava blocchi CMS custom (o un fallback
 * hardcoded da {@code getDefaultBlocks("privacy")}) — soluzione
 * ingestibile editorialmente e a rischio di disallineamento normativo.
 * Iubenda mantiene il documento aggiornato automaticamente quando
 * cambia GDPR/cookie law: e' la single source of truth.</p>
 */
export default function PrivacyPage() {
  return (
    <article className="max-w-4xl mx-auto px-4">
      <header className="mb-8 text-center">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
          Privacy Policy
        </h1>
        <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full mx-auto" />
      </header>

      <IubendaPolicyEmbed kind="privacy" variant="inline" />
    </article>
  );
}
