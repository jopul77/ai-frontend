import { PageRenderer } from "@/components/PageRenderer";
import type { Metadata } from "next";
import { contenutoPagina, metadatiPagina } from "@/lib/pagine-fisse";
import { notFound } from "next/navigation";

export const revalidate = 60;

const METADATI_STORICI: Metadata = {
  title: "Chi siamo",
  description:
    "Il Centro Culturale Blaise Pascal APS nasce a Reggio Emilia nel 1986.",
  alternates: { canonical: "/chi-siamo" },
};

export function generateMetadata(): Promise<Metadata> {
  return metadatiPagina(METADATI_STORICI);
}

export default async function ChiSiamoPage() {
  // Senza una pagina nel CMS i contenuti predefiniti valgono solo per il sito storico.
  const content = await contenutoPagina("chi-siamo");
  if (!content) notFound();
  return (
    <article>
      {/* ── Header ────────────────────────────── */}
      <header className="mb-12 text-center max-w-4xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
          Chi siamo
        </h1>
        <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full mx-auto" />
      </header>

      {/* ── Contenuto dal Page Builder o blocchi predefiniti ── */}
      <PageRenderer content={content} />
    </article>
  );
}
