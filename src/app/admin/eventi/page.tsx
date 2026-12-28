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
import { tipiUsati, tipoAttivita } from "@/lib/tipo-attivita";

type Tipo = string;

/** Quante attività si mostrano per volta sul sito del consigliere. */
const PASSO = 30;
/** Tetto alle attività caricate in una volta: filtri e ricerca lavorano su queste. */
const TETTO = 1000;


export default function AdminEventiPage() {
  const [data, setData] = useState<PageResponse<EventoDto> | null>(null);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { storico } = useSitoAdmin();
  // Sito del consigliere: si carica l'elenco intero, così ricerca, tipo e ordine rispondono subito.
  const [recentiPrima, setRecentiPrima] = useState(true);
  const [tipo, setTipo] = useState<Tipo>("");
  const [cerca, setCerca] = useState("");
  const [mostrate, setMostrate] = useState(PASSO);

  const load = () => {
    setLoading(true);
    setError(null);
    fetch(storico
      ? `/cms-api/eventi?page=${page}&size=20`
      : `/cms-api/eventi?page=0&size=${TETTO}&sort=event_date,desc`)
      .then((r) => {
        if (!r.ok) throw new Error(`Errore ${r.status} ${r.statusText}`);
        return r.json();
      })
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page, storico]);

  const tutte = data?.items ?? [];
  const quante = (t: Tipo) => (t === "" ? tutte.length : tutte.filter((ev) => tipoAttivita(ev) === t).length);
  const testo = cerca.trim().toLowerCase();
  const filtrate = tutte
    .filter((ev) => tipo === "" || tipoAttivita(ev) === tipo)
    .filter((ev) => testo === "" || (ev.titolo ?? "").toLowerCase().includes(testo));
  const ordinate = recentiPrima ? filtrate : [...filtrate].reverse();
  const righe = storico ? tutte : ordinate.slice(0, mostrate);
  const TIPI: Tipo[] = ["", ...tipiUsati(tutte)];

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
    ...(storico
      ? [{
          key: "luogo",
          header: "Luogo",
          mobileLabel: "Luogo",
          priority: "md",
          render: (ev: EventoDto) => ev.luogo || "—",
        } as ColumnDef<EventoDto>]
      : [{
          key: "tipo",
          header: "Tipo",
          mobileLabel: "Tipo",
          priority: "md",
          render: (ev: EventoDto) => (
            <span className="inline-block rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-semibold text-neutral-700 whitespace-nowrap">
              {tipoAttivita(ev)}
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

      {!storico && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={cerca}
            onChange={(e) => { setMostrate(PASSO); setCerca(e.target.value); }}
            placeholder="Cerca nel titolo…"
            aria-label="Cerca nel titolo"
            className="w-full sm:w-72 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
          />
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra per tipo">
            {TIPI.map((t) => (
              <button
                key={t || "tutte"}
                type="button"
                aria-pressed={tipo === t}
                onClick={() => { setMostrate(PASSO); setTipo(t); }}
                className={`rounded-full border px-3 py-1.5 text-sm font-medium ${tipo === t ? "border-[#1a3a5c] bg-[#1a3a5c] text-white" : "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"}`}
              >
                {t || "Tutte"} <span className={tipo === t ? "opacity-80" : "text-neutral-400"}>{quante(t)}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setRecentiPrima((v) => !v)}
            className="ml-auto rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-50"
            title="Inverti l'ordine per data"
          >
            {recentiPrima ? "↓ Dalla più recente" : "↑ Dalla più vecchia"}
          </button>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      <ResponsiveTable
        columns={columns}
        rows={righe}
        keyFn={(ev) => ev.id}
        loading={loading}
        actionsWidthClass="w-56"
        emptyText={storico ? "Nessun evento trovato" : tutte.length > 0 ? "Nessuna attività con questi filtri" : "Nessuna attività"}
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

      {!storico && ordinate.length > righe.length && (
        <button
          type="button"
          onClick={() => setMostrate((n) => n + PASSO)}
          className="mt-4 w-full rounded-lg border border-neutral-300 bg-white py-2 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50"
        >
          Mostra altre {Math.min(PASSO, ordinate.length - righe.length)} (ne restano {ordinate.length - righe.length})
        </button>
      )}

      {/* Pagination */}
      {storico && data && data.totalPages > 1 && (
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
