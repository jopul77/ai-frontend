import IubendaPolicyEmbed from "@/components/IubendaPolicyEmbed";
import type { Metadata } from "next";
import { contenutoPagina, isTemaStorico, metadatiPagina } from "@/lib/pagine-fisse";
import { PageRenderer } from "@/components/PageRenderer";
import { PaginaInPreparazione } from "@/components/PaginaInPreparazione";

export const revalidate = 3600;

const METADATI_STORICI: Metadata = {
  title: "Cookie Policy",
  description: "Informativa sull'utilizzo dei cookie del Centro Culturale Blaise Pascal APS — gestita tramite Iubenda.",
  alternates: { canonical: "/cookie" },
};

/**
 * Pagina pubblica /cookie: mostra la cookie policy ufficiale gestita su
 * Iubenda (stesso policy ID della privacy, sezione /cookie-policy).
 *
 * <p>Vedi {@code /privacy/page.tsx} per il razionale completo della
 * scelta architetturale Iubenda vs CMS fallback.</p>
 */
export function generateMetadata(): Promise<Metadata> {
  return metadatiPagina(METADATI_STORICI);
}

export default async function CookiePage() {
  // L'informativa incorporata qui sotto e' quella del sito storico. Gli altri
  // siti pubblicano la propria dal CMS (pagina "cookie-policy").
  if (!(await isTemaStorico())) {
    const content = await contenutoPagina("cookie-policy");
    if (!content) {
      return <PaginaInPreparazione titolo="Cookie Policy" testo="L'informativa sui cookie di questo sito è in preparazione." />;
    }
    return (
      <article className="max-w-4xl mx-auto px-4">
        <h1 className="text-3xl sm:text-4xl font-bold mb-8 text-center">Cookie Policy</h1>
        <PageRenderer content={content} />
      </article>
    );
  }

  return (
    <article className="max-w-4xl mx-auto px-4">
      <header className="mb-8 text-center">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
          Cookie Policy
        </h1>
        <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full mx-auto" />
      </header>

      <IubendaPolicyEmbed kind="cookie" variant="inline" />
    </article>
  );
}
