"use client";

import Link from "next/link";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import { api, type PageResponse, type ApprofondimentoDto, type ApprofondimentoStatus } from "@/lib/api";
import { SocialPublishButtons } from "@/components/admin/SocialPublishButtons";
import {
  RowActionsToolbar,
  IconActionButton,
  PencilIcon,
  TrashIcon,
} from "@/components/admin/RowActionsToolbar";

const STATUS_TABS: { label: string; value: string | undefined }[] = [
  { label: "Tutti", value: undefined },
  { label: "Proposti", value: "PROPOSED" },
  { label: "Pubblicati", value: "PUBLISHED" },
  { label: "Rifiutati", value: "REJECTED" },
  { label: "Bozze", value: "DRAFT" },
];

const STATUS_BADGE: Record<string, { bg: string; text: string; label: string }> = {
  PROPOSED: { bg: "bg-amber-100", text: "text-amber-700", label: "Proposto" },
  PUBLISHED: { bg: "bg-emerald-100", text: "text-emerald-700", label: "Pubblicato" },
  REJECTED: { bg: "bg-red-100", text: "text-red-700", label: "Rifiutato" },
  DRAFT: { bg: "bg-neutral-100", text: "text-neutral-600", label: "Bozza" },
};

/**
 * Semaforo dello stato pipeline async (Q-FIX1). Visibile solo per gli
 * approfondimenti che provengono dal flusso WhatsApp e sono ancora in
 * elaborazione o hanno fallito uno stage. Quando lo stato e' PROCESSED
 * NON mostriamo il badge per non sporcare la UI con info ridondante.
 */
const PIPELINE_BADGE: Record<string, { bg: string; text: string; label: string; pulse?: boolean }> = {
  SCREENSHOT_PENDING: { bg: "bg-blue-100", text: "text-blue-700", label: "📸 Screenshot…", pulse: true },
  AI_PENDING:         { bg: "bg-indigo-100", text: "text-indigo-700", label: "🤖 AI…", pulse: true },
  POST_PROCESSING:    { bg: "bg-violet-100", text: "text-violet-700", label: "📤 Embedding/reply…", pulse: true },
  FAILED:             { bg: "bg-red-100", text: "text-red-700", label: "⚠️ Pipeline FAILED" },
  PENDING:            { bg: "bg-neutral-100", text: "text-neutral-600", label: "⏳ In attesa", pulse: true },
};

export default function AdminApprofondimentiPage() {
  const { storico } = useSitoAdmin();
  const [data, setData] = useState<PageResponse<ApprofondimentoDto> | null>(null);
  const [page, setPage] = useState(0);
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Q-FIX2: gate i bottoni di pubblicazione/bozza ai soli admin/editor.
  // Stessa logica di AdminShell: legge session.user.roles iniettato dal
  // callback di Auth.js (cfr. lib/auth.ts).
  const { data: session } = useSession();
  const userRoles: string[] = ((session?.user as unknown) as { roles?: string[] })?.roles || [];
  const canPublish = userRoles.includes("admin") || userRoles.includes("editor");

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api.approfondimenti
      .adminAll({ page, size: 20, status: statusFilter })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, [page, statusFilter]);

  useEffect(() => { load(); }, [load]);

  /**
   * Auto-refresh ogni 5s SOLO se almeno una riga e' in pipeline (Q-FIX1).
   * Quando tutto e' PROCESSED smettiamo di pollare per non sprecare
   * cicli e quote DB.
   */
  useEffect(() => {
    const items = data?.items ?? [];
    const hasPending = items.some((a) =>
      a.pipelineStatus &&
      a.pipelineStatus !== "PROCESSED"
    );
    if (!hasPending) return;
    const id = setInterval(load, 5_000);
    return () => clearInterval(id);
  }, [data, load]);

  const handleStatusChange = async (slug: string, status: ApprofondimentoStatus) => {
    setActionLoading(slug);
    try {
      await api.approfondimenti.changeStatus(slug, status);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore nel cambio stato");
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async (id: number, titolo: string) => {
    if (!confirm(`Eliminare "${titolo}"?`)) return;
    try {
      await api.approfondimenti.deleteById(id);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore nell'eliminazione");
    }
  };

  const badge = (status: string) => {
    const b = STATUS_BADGE[status] ?? STATUS_BADGE.DRAFT;
    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${b.bg} ${b.text}`}>
        {b.label}
      </span>
    );
  };

  /**
   * Render semaforo pipeline. Restituisce null per PROCESSED (stato
   * normale, non vale la pena mostrarlo) e per null (non da WhatsApp).
   */
  const pipelineBadge = (pipelineStatus: string | null | undefined) => {
    if (!pipelineStatus || pipelineStatus === "PROCESSED") return null;
    const b = PIPELINE_BADGE[pipelineStatus];
    if (!b) return null;
    return (
      <span
        title={`Pipeline: ${pipelineStatus}`}
        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${b.bg} ${b.text} ${b.pulse ? "animate-pulse" : ""}`}
      >
        {b.label}
      </span>
    );
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">{storico ? "Approfondimenti" : "News"}</h2>
        <Link
          href="/admin/approfondimenti/new"
          className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg hover:bg-emerald-700 transition-colors text-sm font-medium"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuovo
        </Link>
      </div>

      {/* Status filter tabs — horizontally scrollable on mobile to avoid awkward wrap */}
      <div className="flex gap-1.5 mb-4 overflow-x-auto pb-1 -mx-1 px-1 sm:flex-wrap sm:overflow-visible sm:pb-0 sm:mx-0 sm:px-0">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.value;
          return (
            <button
              key={tab.label}
              onClick={() => { setStatusFilter(tab.value); setPage(0); }}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap flex-shrink-0 ${
                active
                  ? "bg-[#1a3a5c] text-white"
                  : "bg-white border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[480px]">
          <thead>
            <tr className="bg-neutral-50 border-b border-neutral-200">
              <th className="text-left px-2 sm:px-4 py-3 font-semibold text-neutral-600">Titolo</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden sm:table-cell">Stato</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden sm:table-cell">Data</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden md:table-cell">Categoria</th>
              <th className="px-2 sm:px-4 py-3 sm:w-56"></th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">Caricamento…</td>
              </tr>
            )}
            {!loading && data?.items.map((a) => (
              <tr key={a.id} className="border-b border-neutral-100 hover:bg-neutral-50 transition-colors">
                <td className="px-2 sm:px-4 py-3">
                  <div className="font-medium text-neutral-800 flex items-center gap-2 flex-wrap">
                    {/* Q-FIX2: titolo cliccabile → apre la pagina di edit */}
                    <Link
                      href={`/admin/approfondimenti/${a.id}/edit`}
                      className="break-words hover:text-[#4a90c4] hover:underline transition-colors"
                    >
                      {a.titolo}
                    </Link>
                    {a.aiSuggestionJson && <span className="text-[10px] bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded-full font-semibold">🤖 AI</span>}
                    {pipelineBadge(a.pipelineStatus)}
                  </div>
                  {/* Mobile-only: show status badge inline since Stato column is hidden on <sm */}
                  <div className="sm:hidden mt-1 flex items-center gap-2 flex-wrap">
                    {badge(a.status ?? "DRAFT")}
                    <span className="text-[11px] text-neutral-400">
                      {new Date(a.data).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  </div>
                  {a.fonte && <div className="text-xs text-neutral-400 mt-0.5 break-words">{a.fonte}</div>}
                  {a.descriptionSource && a.descriptionSource !== "MANUAL" && (
                    <div className="text-[10px] text-neutral-400 mt-0.5">
                      {/* Q-WA-VAR-A5: badge sorgente con USER_SUPPLIED in evidenza */}
                      Sorgente: {
                        a.descriptionSource === "USER_SUPPLIED" ? (
                          <span className="text-blue-700 font-semibold">👤 Testo dell&apos;editore</span>
                        ) : a.descriptionSource === "AI_WITH_CITATION" ? (
                          "🤖 AI + citazione"
                        ) : a.descriptionSource === "AI_LOW_CONFIDENCE" ? (
                          "⚠️ AI (low confidence)"
                        ) : a.descriptionSource === "AI_TRUNCATED" ? (
                          "🤖 AI (troncato)"
                        ) : a.descriptionSource === "AI_NO_CITATION" ? (
                          "🤖 AI (no citazione)"
                        ) : a.descriptionSource === "AI_SUGGESTION" ? (
                          "🤖 AI"
                        ) : (
                          "📰 Estratto"
                        )
                      }
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 hidden sm:table-cell">{badge(a.status ?? "DRAFT")}</td>
                <td className="px-4 py-3 text-neutral-500 hidden sm:table-cell text-xs">
                  {new Date(a.data).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" })}
                </td>
                <td className="px-4 py-3 text-neutral-500 hidden md:table-cell text-xs">
                  {a.categories?.filter((c) => c.slug !== "approfondimenti").map((c) => c.name).join(", ") || "—"}
                </td>
                <td className="px-2 sm:px-4 py-3 text-right">
                  {/* UX cleanup: i bottoni sono ora raggruppati in tre cluster
                      con separatore verticale (Stato | Modifica/Elimina | Social)
                      invece di essere allineati uno dopo l'altro senza gerarchia. */}
                  <RowActionsToolbar
                    status={
                      canPublish ? (
                        <>
                          {a.status === "PROPOSED" && (
                            <>
                              <button
                                onClick={() => handleStatusChange(a.slug, "PUBLISHED")}
                                disabled={actionLoading === a.slug}
                                title="Approva e pubblica"
                                className="text-emerald-700 hover:text-emerald-900 font-semibold text-[11px] uppercase bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2.5 py-1.5 rounded shadow-sm disabled:opacity-50"
                              >
                                ✓ Approva
                              </button>
                              <button
                                onClick={() => handleStatusChange(a.slug, "REJECTED")}
                                disabled={actionLoading === a.slug}
                                title="Rifiuta"
                                className="text-red-700 hover:text-red-900 font-semibold text-[11px] uppercase bg-red-100 hover:bg-red-200 border border-red-300 px-2.5 py-1.5 rounded shadow-sm disabled:opacity-50"
                              >
                                ✕ Rifiuta
                              </button>
                            </>
                          )}
                          {a.status === "REJECTED" && (
                            <button
                              onClick={() => handleStatusChange(a.slug, "PUBLISHED")}
                              disabled={actionLoading === a.slug}
                              title="Ripubblica"
                              className="text-emerald-700 hover:text-emerald-900 font-semibold text-[11px] uppercase bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2.5 py-1.5 rounded shadow-sm disabled:opacity-50"
                            >
                              ↺ Ripubblica
                            </button>
                          )}
                          {a.status === "PUBLISHED" && (
                            <button
                              onClick={() => handleStatusChange(a.slug, "DRAFT")}
                              disabled={actionLoading === a.slug}
                              title="Riporta in bozza"
                              className="text-amber-700 hover:text-amber-900 font-semibold text-[11px] uppercase bg-amber-100 hover:bg-amber-200 border border-amber-300 px-2.5 py-1.5 rounded shadow-sm disabled:opacity-50"
                            >
                              📝 Bozza
                            </button>
                          )}
                          {a.status === "DRAFT" && (
                            <button
                              onClick={() => handleStatusChange(a.slug, "PUBLISHED")}
                              disabled={actionLoading === a.slug}
                              title="Pubblica"
                              className="text-emerald-700 hover:text-emerald-900 font-semibold text-[11px] uppercase bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 px-2.5 py-1.5 rounded shadow-sm disabled:opacity-50"
                            >
                              ✓ Pubblica
                            </button>
                          )}
                        </>
                      ) : null
                    }
                    manage={
                      <>
                        <IconActionButton
                          title="Modifica"
                          href={`/admin/approfondimenti/${a.id}/edit`}
                        >
                          {PencilIcon}
                        </IconActionButton>
                        <IconActionButton
                          title="Elimina"
                          variant="danger"
                          onClick={() => handleDelete(a.id, a.titolo)}
                        >
                          {TrashIcon}
                        </IconActionButton>
                      </>
                    }
                    social={
                      canPublish ? (
                        <SocialPublishButtons
                          entityType="approfondimenti"
                          idOrSlug={a.id}
                          status={a.status}
                          facebookPostId={a.facebookPostId}
                          facebookPublishedAt={a.facebookPublishedAt}
                          instagramMediaId={a.instagramMediaId}
                          instagramPublishedAt={a.instagramPublishedAt}
                          compact
                          onPublished={() => load()}
                        />
                      ) : null
                    }
                  />
                </td>
              </tr>
            ))}
            {!loading && (!data || data.items.length === 0) && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-neutral-400">
                  {statusFilter ? `Nessun approfondimento con stato "${STATUS_BADGE[statusFilter]?.label ?? statusFilter}"` : storico ? "Nessun approfondimento trovato" : "Nessuna news"}
                </td>
              </tr>
            )}
          </tbody>
        </table></div></div>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30">
            ← Precedente
          </button>
          <span className="text-sm text-neutral-500">Pagina {page + 1} di {data.totalPages}</span>
          <button disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30">
            Successiva →
          </button>
        </div>
      )}
    </div>
  );
}
