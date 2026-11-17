import { api } from "@/lib/api";
import { PageRenderer } from "@/components/PageRenderer";
import { getDefaultBlocks } from "@/lib/default-page-blocks";
import { serializeBlocks } from "@/components/admin/builder/types";
import type { Metadata } from "next";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Sostienici",
  description:
    "Sostieni il Centro Culturale Blaise Pascal APS con il 5×1000, donazioni e contributi.",
  alternates: { canonical: "/sostienici" },
};

export default async function SostieniciPage() {
  let page;
  try {
    page = await api.pages.bySlug("sostienici");
  } catch {
    page = null;
  }

  const content = page?.content || serializeBlocks(getDefaultBlocks("sostienici"));

  return (
    <article>
      {/* Header */}
      <header className="mb-12 text-center max-w-4xl mx-auto">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
          Sostienici
        </h1>
        <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full mx-auto" />
        <p className="mt-4 text-neutral-600 text-lg max-w-2xl mx-auto">
          Il Centro Culturale Blaise Pascal APS vive grazie al contributo dei suoi amici e sostenitori.
          Ogni gesto di generosità ci permette di continuare a promuovere cultura, dialogo e incontro.
        </p>
      </header>

      <PageRenderer content={content} />
    </article>
  );
}

