import { api } from "@/lib/api";
import { PageRenderer } from "@/components/PageRenderer";
import { getDefaultBlocks } from "@/lib/default-page-blocks";
import { serializeBlocks } from "@/components/admin/builder/types";
import type { Metadata } from "next";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Chi siamo",
  description:
    "Il Centro Culturale Blaise Pascal APS nasce a Reggio Emilia nel 1986.",
  alternates: { canonical: "/chi-siamo" },
};

export default async function ChiSiamoPage() {
  let page;
  try {
    page = await api.pages.bySlug("chi-siamo");
  } catch {
    page = null;
  }

  const content = page?.content || serializeBlocks(getDefaultBlocks("chi-siamo"));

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
