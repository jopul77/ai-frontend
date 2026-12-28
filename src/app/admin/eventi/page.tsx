"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type PageResponse, type EventoDto } from "@/lib/api";
import { ResponsiveTable, type ColumnDef } from "@/components/admin/ResponsiveTable";
import { SocialPublishButtons } from "@/components/admin/SocialPublishButtons";
import {
  RowActionsToolbar,
  IconActionButton,
  PencilIcon,
  TrashIcon,
} from "@/components/admin/RowActionsToolbar";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";

type Ordine = "recenti" | "vecchie" | "tipo";

/** Parametri di ordinamento per il backend. */
const ORDINAMENTI: Record<Ordine, string> = {
  recenti: "sort=event_date,desc",
  vecchie: "sort=event_date,asc",
  tipo: "sort=location,asc&sort=event_date,desc",
};

/** "In Consiglio" per le attività nate da una seduta, "Sul territorio" per le altre. */
function tipoDi(luogo: string | null | undefined): string {
  return (luogo ?? "").toLowerCase().includes("consiglio") ? "In Consiglio" : "Sul territorio";
}

export default function AdminEventiPage() {
  const [data, setData] = useState<PageResponse<EventoDto> | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ordine, setOrdine] = useState<Ordine>("recenti");
  const { storico } = useSitoAdmin();

  const load = () => {
    setLoading(true);
    setError(null);
    fetch(`/cms-api/eventi?page=${page}&size=20&${ORDINAMENTI[ordine]}`)
      .then((r) => {
        if (!r.ok) throw new Error(`Errore ${r.status} ${r.statusText}`);
        return r.json();
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, ordine]);

  const handleDelete = async (slug: string, titolo: string) => {
    if (!confirm(`Eliminare "${titolo}"?`)) return;
    try {
      await api.eventi.delete(slug);
      load();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore nell'eliminazione");
    }
  };

  const columns: ColumnDef<EventoDto>[] = [
    {
      key: "titolo",
      header: "Titolo",
      hideMobileLabel: true,
      // Q-FIX2: titolo cliccabile → apre la pagina di edit dell'evento
      render: (ev) => (
        <Link
          href={`/admin/eventi/${ev.slug}/edit`}
          className="font-medium text-neutral-800 hover:text-[#4a90c4] hover:underline transition-colors"
        >
          {ev.titolo}
        </Link>
      ),
    },
    {
      key: "data",
      header: "Data",
      mobileLabel: "Data",
      priority: "sm",
      render: (ev) =>
        new Date(ev.data).toLocaleDateString("it-IT", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
    },
    {
      key: "luogo",
      header: "Luogo",
      mobileLabel: "Luogo",
      priority: "md",
      render: (ev) => ev.luogo || "—",
    },
    ...(storico
      ? []
      : [{
          key: "tipo",
          header: "Tipo",
          mobileLabel: "Tipo",
          priority: "md",
          render: (ev: EventoDto) => (
            <span className="inline-block rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-700 whitespace-nowrap">
              {tipoDi(ev.luogo)}
            </span>
          ),
        } as ColumnDef<EventoDto>]),
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">{storico ? "Eventi" : "Attività"}</h2>
        <Link
          href="/admin/eventi/new"
          className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-4 py-2 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          {storico ? "Nuovo evento" : "Nuova attività"}
        </Link>
      </div>

      <label className="mb-4 flex items-center gap-2 text-sm text-neutral-600">
        Ordina per
        <select
          value={ordine}
          onChange={(e) => { setPage(0); setOrdine(e.target.value as Ordine); }}
          className="rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-800"
        >
          <option value="recenti">Data, dalla più recente</option>
          <option value="vecchie">Data, dalla più vecchia</option>
          {!storico && <option value="tipo">Tipo (In Consiglio, Sul territorio)</option>}
        </select>
      </label>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <ResponsiveTable
        columns={columns}
        rows={data?.items ?? []}
        keyFn={(ev) => ev.id}
        loading={loading}
        actionsWidthClass="w-56"
        emptyText={storico ? "Nessun evento trovato" : "Nessuna attività"}
        actions={(ev) => (
          // UX cleanup: Modifica/Elimina come icone, separate dai social
          // tramite separatore verticale, per ridurre rumore visivo.
          <RowActionsToolbar
            manage={
              <>
                <IconActionButton title="Modifica" href={`/admin/eventi/${ev.slug}/edit`}>
                  {PencilIcon}
                </IconActionButton>
                <IconActionButton
                  title="Elimina"
                  variant="danger"
                  onClick={() => handleDelete(ev.slug, ev.titolo)}
                >
                  {TrashIcon}
                </IconActionButton>
              </>
            }
            social={
              <SocialPublishButtons
                entityType="eventi"
                idOrSlug={ev.slug}
                status={ev.status}
                facebookPostId={ev.facebookPostId}
                facebookPublishedAt={ev.facebookPublishedAt}
                instagramMediaId={ev.instagramMediaId}
                instagramPublishedAt={ev.instagramPublishedAt}
                compact
                onPublished={() => load()}
              />
            }
          />
        )}
      />

      {/* Pagination */}
      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30"
          >
            ← Precedente
          </button>
          <span className="text-sm text-neutral-500">
            Pagina {page + 1} di {data.totalPages}
          </span>
          <button
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30"
          >
            Successiva →
          </button>
        </div>
      )}
    </div>
  );
}
