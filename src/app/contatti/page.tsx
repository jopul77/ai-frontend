import { PageRenderer } from "@/components/PageRenderer";
import type { Metadata } from "next";
import { contenutoPagina, isTemaStorico, metadatiPagina } from "@/lib/pagine-fisse";
import { PaginaContatti } from "@/themes/consigliere/PagineCms";
import { PaginaInPreparazione } from "@/components/PaginaInPreparazione";

export const revalidate = 60;

const METADATI_STORICI: Metadata = {
  title: "Contatti",
  description:
    "Contatta il Centro Culturale Blaise Pascal APS di Reggio Emilia. Indirizzo, email, telefono e mappa.",
  alternates: { canonical: "/contatti" },
};

export function generateMetadata(): Promise<Metadata> {
  return metadatiPagina(METADATI_STORICI);
}

export default async function ContattiPage() {
  // Senza una pagina nel CMS i contenuti predefiniti valgono solo per il sito storico.
  const content = await contenutoPagina("contatti");
  if (!(await isTemaStorico())) return <PaginaContatti contenuto={content} />;
  if (!content) {
    return <PaginaInPreparazione titolo="Contatti" testo="I recapiti saranno pubblicati qui a breve." />;
  }
  return (
    <article>
      {/* Header */}
      <header className="mb-12 text-center max-w-4xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
          Contatti
        </h1>
        <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full mx-auto" />
      </header>

      <PageRenderer content={content} />
    </article>
  );
}

