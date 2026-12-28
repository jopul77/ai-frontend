"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { pagineDelSito } from "@/lib/site-pages";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import { ImportaPacchetto } from "@/components/admin/ImportaPacchetto";
import { api, type PageDto } from "@/lib/api";

/**
 * Stato di ogni pagina: controlla se ha già contenuto personalizzato nel DB.
 */
interface PageStatus {
  slug: string;
  hasContent: boolean;
  loading: boolean;
}

export default function AdminPaginePage() {
  const { storico } = useSitoAdmin();
  const SITE_PAGES = pagineDelSito(storico);
  const isSitePage = (slug: string) => SITE_PAGES.some((p) => p.slug === slug);
  const [statuses, setStatuses] = useState<Record<string, PageStatus>>({});
  const [customPages, setCustomPages] = useState<PageDto[]>([]);
  const [loadingCustom, setLoadingCustom] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    // Per ogni pagina del sito, verifica se esiste nel DB Pages
    SITE_PAGES.forEach((sp) => {
      setStatuses((prev) => ({
        ...prev,
        [sp.slug]: { slug: sp.slug, hasContent: false, loading: true },
      }));

      fetch(`/cms-api/pages/${sp.slug}`)
        .then((r) => {
          if (r.ok) return r.json();
          return null;
        })
        .then((data) => {
          setStatuses((prev) => ({
            ...prev,
            [sp.slug]: {
              slug: sp.slug,
              hasContent: !!data?.content,
              loading: false,
            },
          }));
        })
        .catch(() => {
          setStatuses((prev) => ({
            ...prev,
            [sp.slug]: { slug: sp.slug, hasContent: false, loading: false },
          }));
        });
    });

    // Carica pagine custom dal DB
    api.pages
      .list({ size: 100, all: true })
      .then((res) => {
        const custom = res.items.filter((p) => !isSitePage(p.slug));
        setCustomPages(custom);
      })
      .catch(() => {})
      .finally(() => setLoadingCustom(false));
  }, []);

  const handleDelete = async (slug: string) => {
    if (!confirm(`Sei sicuro di voler eliminare la pagina "${slug}"? L'azione è irreversibile.`)) return;
    setDeleting(slug);
    try {
      await api.pages.delete(slug);
      setCustomPages((prev) => prev.filter((p) => p.slug !== slug));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore durante l'eliminazione");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-8 flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-[#1a3a5c]">Pagine del sito</h2>
          <p className="text-neutral-500 mt-1 text-sm max-w-2xl">
            Gestisci il contenuto delle pagine del sito. Usa il <strong>Page Builder</strong> per
            costruire ogni pagina con blocchi: testo, immagini, hero, colonne, video e molto altro.
          </p>
        </div>
        <Link
          href="/admin/pagine/new"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1a3a5c] text-white text-sm font-semibold hover:bg-[#2a5a8c] transition-colors shadow-sm shrink-0"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuova pagina
        </Link>
      </div>

      <ImportaPacchetto />

      {/* Griglia pagine del sito (fisse) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SITE_PAGES.map((sp) => {
          const status = statuses[sp.slug];
          const isLoading = status?.loading ?? true;
          const hasContent = status?.hasContent ?? false;

          return (
            <div
              key={sp.slug}
              className="group bg-white rounded-xl border border-neutral-200 hover:border-[#4a90c4]/40 hover:shadow-lg transition-all duration-200 overflow-hidden"
            >
              {/* Barra superiore colorata */}
              <div className="h-1.5 bg-gradient-to-r from-[#1a3a5c] to-[#4a90c4]" />

              <div className="p-5">
                {/* Icona + titolo + badge */}
                <div className="flex items-start gap-3 mb-3">
                  <span className="text-2xl shrink-0 mt-0.5">{sp.icon}</span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-bold text-[#1a3a5c] text-lg leading-tight">
                      {sp.title}
                    </h3>
                    <p className="text-xs text-neutral-400 font-mono mt-0.5">
                      {sp.route}
                    </p>
                  </div>
                  {/* Badge stato */}
                  <div className="shrink-0">
                    {isLoading ? (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-neutral-100 text-neutral-400">
                        …
                      </span>
                    ) : hasContent ? (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700">
                        Personalizzata
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">
                        Predefinita
                      </span>
                    )}
                  </div>
                </div>

                {/* Descrizione */}
                <p className="text-sm text-neutral-500 mb-5 leading-relaxed">
                  {sp.description}
                </p>

                {/* Azioni */}
                <div className="flex items-center gap-2">
                  <Link
                    href={`/admin/pagine/${sp.slug}/edit`}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1a3a5c] text-white text-xs font-semibold hover:bg-[#2a5a8c] transition-colors shadow-sm"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Modifica
                  </Link>
                  <a
                    href={sp.route}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 text-neutral-500 text-xs font-medium hover:bg-neutral-50 hover:text-neutral-700 transition-colors"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    Visualizza
                  </a>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Pagine personalizzate (custom) ── */}
      <div className="mt-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-xl font-bold text-[#1a3a5c]">Pagine personalizzate</h3>
            <p className="text-neutral-500 text-sm mt-0.5">
              Pagine create con slug custom, accessibili su <code className="bg-neutral-100 px-1 rounded text-xs">/{"{slug}"}</code>
            </p>
          </div>
        </div>

        {loadingCustom ? (
          <div className="text-center py-8 text-neutral-400 text-sm">Caricamento…</div>
        ) : customPages.length === 0 ? (
          <div className="bg-neutral-50 border border-dashed border-neutral-300 rounded-xl px-6 py-10 text-center">
            <p className="text-neutral-400 mb-3">Nessuna pagina personalizzata</p>
            <Link
              href="/admin/pagine/new"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#4a90c4] hover:text-[#1a3a5c] transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Crea la prima pagina
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {customPages.map((p) => (
              <div
                key={p.id}
                className="group bg-white rounded-xl border border-neutral-200 hover:border-[#4a90c4]/40 hover:shadow-lg transition-all duration-200 overflow-hidden"
              >
                <div className="h-1.5 bg-gradient-to-r from-emerald-500 to-teal-500" />
                <div className="p-5">
                  <div className="flex items-start gap-3 mb-3">
                    <span className="text-2xl shrink-0 mt-0.5">📄</span>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-[#1a3a5c] text-lg leading-tight truncate">
                        {p.title}
                      </h3>
                      <p className="text-xs text-neutral-400 font-mono mt-0.5">
                        /{p.slug}
                      </p>
                    </div>
                    <span className={`shrink-0 inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      (p.status === "publish" || p.status === "PUBLISHED")
                        ? "bg-green-100 text-green-700"
                        : "bg-neutral-100 text-neutral-500"
                    }`}>
                      {(p.status === "publish" || p.status === "PUBLISHED") ? "Pubblicata" : "Bozza"}
                    </span>
                  </div>

                  {p.publishedAt && (
                    <p className="text-xs text-neutral-400 mb-4">
                      Creata il {new Date(p.publishedAt).toLocaleDateString("it-IT")}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/pagine/${p.slug}/edit`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1a3a5c] text-white text-xs font-semibold hover:bg-[#2a5a8c] transition-colors shadow-sm"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                      </svg>
                      Modifica
                    </Link>
                    <a
                      href={`/${p.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-200 text-neutral-500 text-xs font-medium hover:bg-neutral-50 hover:text-neutral-700 transition-colors"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                      Visualizza
                    </a>
                    <button
                      onClick={() => handleDelete(p.slug)}
                      disabled={deleting === p.slug}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 text-red-500 text-xs font-medium hover:bg-red-50 hover:text-red-700 transition-colors disabled:opacity-50 ml-auto"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                      {deleting === p.slug ? "…" : "Elimina"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Info box */}
      <div className="mt-8 bg-neutral-50 border border-neutral-200 rounded-xl px-5 py-4 text-sm text-neutral-600">
        <div className="flex gap-3">
          <span className="text-lg shrink-0">💡</span>
          <div>
            <p className="font-semibold text-neutral-700 mb-1">Come funziona</p>
            <p className="text-xs leading-relaxed text-neutral-500">
              Le pagine del sito hanno un layout dedicato con contenuto predefinito. Quando personalizzi una pagina con il
              Page Builder, il contenuto a blocchi sostituisce il fallback predefinito. Puoi anche creare nuove pagine
              personalizzate con slug custom, accessibili direttamente dall&apos;URL.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
