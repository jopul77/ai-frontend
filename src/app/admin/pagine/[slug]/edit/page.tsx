import { PageEditor } from "@/components/admin/PageEditor";
import { findSitePage } from "@/lib/site-pages";

export default async function EditPaginaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const sitePage = findSitePage(slug);

  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">
        {sitePage ? `Modifica: ${sitePage.title}` : "Modifica pagina"}
      </h2>
      <PageEditor slug={slug} />
    </div>
  );
}
