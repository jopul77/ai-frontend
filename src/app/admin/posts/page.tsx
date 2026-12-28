"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type PageResponse, type PostDto } from "@/lib/api";
import { ResponsiveTable, type ColumnDef } from "@/components/admin/ResponsiveTable";

export default function AdminPostsPage() {
  const [data, setData] = useState<PageResponse<PostDto> | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setLoading(true);
    setError(null);
    fetch(`/cms-api/posts?page=${page}&size=20`)
      .then((r) => {
        if (!r.ok) throw new Error(`Errore ${r.status} ${r.statusText}`);
        return r.json();
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page]);

  const handleDelete = async (slug: string, title: string) => {
    if (!confirm(`Eliminare "${title}"?`)) return;
    try {
      await api.posts.delete(slug);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore nell'eliminazione");
    }
  };

  // ResponsiveTable columns: rendono la stessa cella sia in modalita' table
  // (>=sm) sia in modalita' card (<sm). Su mobile la priority "sm"/"md" e'
  // ignorata: tutte le colonne compaiono nella card.
  const columns: ColumnDef<PostDto>[] = [
    {
      key: "title",
      header: "Titolo",
      hideMobileLabel: true,
      render: (p) => p.title,
    },
    {
      key: "status",
      header: "Stato",
      mobileLabel: "Stato",
      priority: "sm",
      render: (p) => (
        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
          (p.status === "publish" || p.status === "PUBLISHED") ? "bg-green-100 text-green-700" : "bg-neutral-100 text-neutral-500"
        }`}>
          {(p.status === "publish" || p.status === "PUBLISHED") ? "Pubblicato" : "Bozza"}
        </span>
      ),
    },
    {
      key: "categories",
      header: "Categorie",
      mobileLabel: "Cat.",
      priority: "md",
      render: (p) => p.categories?.map((c) => c.name).join(", ") || "—",
    },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">Post</h2>
        <Link href="/admin/posts/new"
          className="inline-flex items-center gap-2 bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 transition-colors text-sm font-medium">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuovo post
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      <ResponsiveTable
        columns={columns}
        rows={data?.items ?? []}
        keyFn={(p) => p.id}
        loading={loading}
        emptyText="Nessun post trovato"
        actions={(p) => (
          <>
            <Link href={`/admin/posts/${p.slug}/edit`} className="text-orange-600 hover:text-orange-800 font-medium text-xs uppercase">
              Modifica
            </Link>
            <button onClick={() => handleDelete(p.slug, p.title)} className="text-red-500 hover:text-red-700 font-medium text-xs uppercase">
              Elimina
            </button>
          </>
        )}
      />

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30">← Precedente</button>
          <span className="text-sm text-neutral-500">Pagina {page + 1} di {data.totalPages}</span>
          <button disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30">Successiva →</button>
        </div>
      )}
    </div>
  );
}
