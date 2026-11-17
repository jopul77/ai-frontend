"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type {
  AiCorrectionMemoryDto,
  AiCorrectionsListFilters,
  AiCorrectionsStatsDto,
  PageResponse,
} from "@/lib/api";

type HasChangesFilter = "all" | "changed" | "confirmed";
type ChangedFieldFilter = "" | "titolo" | "contenuto" | "fonte" | "autori" | "data";

const PAGE_SIZE = 20;

function pct(num: number, den: number): string {
  if (den <= 0) return "0%";
  return `${Math.round((num / den) * 100)}%`;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("it-IT", {
      year: "numeric", month: "short", day: "numeric",
      hour: "2-digit", minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function stripHtml(html: string | null): string {
  if (!html) return "";
  if (typeof window === "undefined") return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  const div = document.createElement("div");
  div.innerHTML = html;
  return (div.textContent || "").replace(/\s+/g, " ").trim();
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max).trimEnd() + "…";
}

function FieldBadge({ label, changed }: { label: string; changed: boolean }) {
  return (
    <span
      className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
        changed ? "bg-amber-100 text-amber-800" : "bg-neutral-100 text-neutral-400"
      }`}
    >
      {label}
    </span>
  );
}

function StatCard({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string | number;
  sub?: string;
  accent?: "default" | "purple" | "amber" | "emerald";
}) {
  const accentBg =
    accent === "purple" ? "bg-purple-50 border-purple-200"
    : accent === "amber"  ? "bg-amber-50 border-amber-200"
    : accent === "emerald" ? "bg-emerald-50 border-emerald-200"
    : "bg-white border-neutral-200";
  return (
    <div className={`rounded-lg border p-4 ${accentBg}`}>
      <div className="text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">{label}</div>
      <div className="text-2xl font-bold text-neutral-900 mt-1">{value}</div>
      {sub && <div className="text-xs text-neutral-500 mt-0.5">{sub}</div>}
    </div>
  );
}

function DiffRow({
  label,
  aiValue,
  corrValue,
  changed,
  html,
}: {
  label: string;
  aiValue: string | null;
  corrValue: string | null;
  changed: boolean;
  html?: boolean;
}) {
  const ai   = html ? stripHtml(aiValue)   : (aiValue   ?? "");
  const corr = html ? stripHtml(corrValue) : (corrValue ?? "");
  return (
    <div className={`grid grid-cols-1 md:grid-cols-[110px_1fr_1fr] gap-2 md:gap-3 py-2 border-b border-neutral-100 last:border-0 ${
      changed ? "bg-amber-50/40" : ""
    }`}>
      <div className="text-xs font-semibold text-neutral-700 flex items-center gap-1.5 md:block">
        <span className="uppercase tracking-wide">{label}</span>
        {changed && (
          <span className="text-[9px] px-1 py-0.5 rounded bg-amber-200 text-amber-900 font-bold">
            CAMBIATO
          </span>
        )}
      </div>
      <div className="text-xs text-neutral-700 whitespace-pre-wrap break-words">
        <span className="text-[10px] uppercase text-neutral-400 block mb-0.5">AI proposto</span>
        {ai ? truncate(ai, 600) : <span className="text-neutral-400 italic">—</span>}
      </div>
      <div className="text-xs text-neutral-900 whitespace-pre-wrap break-words">
        <span className="text-[10px] uppercase text-emerald-600 block mb-0.5">Editor corretto</span>
        {corr ? truncate(corr, 600) : <span className="text-neutral-400 italic">—</span>}
      </div>
    </div>
  );
}

export default function AdminAiCorrectionsPage() {
  const [stats, setStats] = useState<AiCorrectionsStatsDto | null>(null);
  const [pageData, setPageData] = useState<PageResponse<AiCorrectionMemoryDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // filters
  const [hasChanges, setHasChanges] = useState<HasChangesFilter>("all");
  const [changedField, setChangedField] = useState<ChangedFieldFilter>("");
  const [fromDate, setFromDate] = useState<string>("");
  const [toDate, setToDate] = useState<string>("");
  const [search, setSearch] = useState<string>("");
  const [page, setPage] = useState(0);

  const [expandedId, setExpandedId] = useState<number | null>(null);

  const filters: AiCorrectionsListFilters = useMemo(() => {
    const f: AiCorrectionsListFilters = { page, size: PAGE_SIZE };
    if (hasChanges === "changed")        f.hasChanges = true;
    else if (hasChanges === "confirmed") f.hasChanges = false;
    if (changedField) f.changedField = changedField;
    if (fromDate)     f.fromDate = fromDate;
    if (toDate)       f.toDate = toDate;
    if (search.trim()) f.search = search.trim();
    return f;
  }, [page, hasChanges, changedField, fromDate, toDate, search]);

  // Fetch stats once
  useEffect(() => {
    api.approfondimenti.adminAiCorrectionsStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  // Fetch list whenever filters change
  useEffect(() => {
    setLoading(true);
    setError(null);
    api.approfondimenti.adminListAiCorrections(filters)
      .then((res) => { setPageData(res); })
      .catch((e) => { setError(e?.message ?? "Errore nel caricamento"); })
      .finally(() => setLoading(false));
  }, [filters]);

  // Reset page when filters (not pagination) change
  useEffect(() => {
    setPage(0);
  }, [hasChanges, changedField, fromDate, toDate, search]);

  const items = pageData?.items ?? [];
  const totalItems = pageData?.totalItems ?? 0;
  const totalPages = pageData?.totalPages ?? 0;

  return (
    <div className="space-y-6">
      {/* ── Header ───────────────────────────── */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Correzioni AI</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Memoria globale delle correzioni editoriali certificate: ogni riga viene
            usata come few-shot RAG nel prompt dei prossimi articoli simili.
          </p>
        </div>
      </div>

      {/* ── Stats cards ──────────────────────── */}
      {stats && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard label="Totale correzioni" value={stats.total} accent="purple" />
          <StatCard
            label="Con modifiche"
            value={stats.withChanges}
            sub={`${pct(stats.withChanges, stats.total)} del totale`}
            accent="amber"
          />
          <StatCard
            label="Ultimi 30 giorni"
            value={stats.last30Days}
            accent="emerald"
          />
          <StatCard
            label="Confermate senza edit"
            value={stats.total - stats.withChanges}
            sub="editor ha approvato l'AI"
          />
        </div>
      )}

      {/* ── Field change rate ────────────────── */}
      {stats && stats.total > 0 && (
        <div className="rounded-lg border border-neutral-200 bg-white p-4">
          <div className="text-xs font-semibold text-neutral-700 uppercase tracking-wider mb-3">
            Tasso di correzione per campo
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { k: "titolo",    c: stats.titoloChangedCount },
              { k: "contenuto", c: stats.contenutoChangedCount },
              { k: "fonte",     c: stats.fonteChangedCount },
              { k: "autori",    c: stats.autoriChangedCount },
              { k: "data",      c: stats.dataChangedCount },
            ].map((f) => (
              <div key={f.k} className="text-sm">
                <div className="text-neutral-500 text-xs capitalize">{f.k}</div>
                <div className="font-semibold text-neutral-900">
                  {pct(f.c, stats.total)}{" "}
                  <span className="text-xs font-normal text-neutral-400">({f.c})</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Filters ──────────────────────────── */}
      <div className="rounded-lg border border-neutral-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          {(["all", "changed", "confirmed"] as HasChangesFilter[]).map((v) => (
            <button
              key={v}
              onClick={() => setHasChanges(v)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                hasChanges === v
                  ? "bg-neutral-900 text-white border-neutral-900"
                  : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
              }`}
            >
              {v === "all" ? "Tutte" : v === "changed" ? "Con modifiche" : "Conferme"}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="col-span-2 md:col-span-1">
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
              Campo cambiato
            </label>
            <select
              value={changedField}
              onChange={(e) => setChangedField(e.target.value as ChangedFieldFilter)}
              className="mt-1 w-full rounded-md border border-neutral-200 px-2 py-1.5 text-sm"
            >
              <option value="">Qualsiasi</option>
              <option value="titolo">Titolo</option>
              <option value="contenuto">Contenuto</option>
              <option value="fonte">Fonte</option>
              <option value="autori">Autori</option>
              <option value="data">Data</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
              Dalla data
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-200 px-2 py-1.5 text-sm"
            />
          </div>

          <div>
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
              Alla data
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-neutral-200 px-2 py-1.5 text-sm"
            />
          </div>

          <div className="col-span-2 md:col-span-1">
            <label className="text-[11px] uppercase tracking-wider text-neutral-500 font-semibold">
              Cerca nelle note
            </label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="es. fonte sbagliata"
              className="mt-1 w-full rounded-md border border-neutral-200 px-2 py-1.5 text-sm"
            />
          </div>
        </div>

        {(hasChanges !== "all" || changedField || fromDate || toDate || search) && (
          <div className="flex justify-end">
            <button
              onClick={() => {
                setHasChanges("all"); setChangedField(""); setFromDate("");
                setToDate(""); setSearch("");
              }}
              className="text-xs text-neutral-500 hover:text-neutral-800 underline"
            >
              Resetta filtri
            </button>
          </div>
        )}
      </div>

      {/* ── Table ────────────────────────────── */}
      <div className="rounded-lg border border-neutral-200 bg-white overflow-hidden">
        {loading && <div className="p-8 text-center text-sm text-neutral-500">Caricamento…</div>}
        {error   && <div className="p-8 text-center text-sm text-red-600">{error}</div>}
        {!loading && !error && items.length === 0 && (
          <div className="p-8 text-center text-sm text-neutral-500">
            Nessuna correzione trovata con i filtri selezionati.
          </div>
        )}
        {!loading && !error && items.length > 0 && (
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 text-neutral-600 text-xs uppercase tracking-wider">
              <tr>
                <th className="text-left px-4 py-2.5 font-semibold">Data</th>
                <th className="text-left px-4 py-2.5 font-semibold">Approfondimento</th>
                <th className="text-left px-4 py-2.5 font-semibold">Editor</th>
                <th className="text-left px-4 py-2.5 font-semibold">Campi cambiati</th>
                <th className="text-left px-4 py-2.5 font-semibold">Nota editoriale</th>
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {items.map((c) => {
                const isExpanded = expandedId === c.id;
                const noteText = c.correctionNote?.trim() ?? "";
                return (
                  <Fragment key={c.id}>
                    <tr
                      className="border-t border-neutral-100 hover:bg-neutral-50/60 cursor-pointer"
                      onClick={() => setExpandedId(isExpanded ? null : c.id)}
                    >
                      <td className="px-4 py-3 text-xs text-neutral-600 whitespace-nowrap">
                        {formatDate(c.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        {c.approfondimentoTitolo ? (
                          <Link
                            href={`/admin/approfondimenti/${c.approfondimentoSlug ?? c.approfondimentoId}`}
                            onClick={(e) => e.stopPropagation()}
                            className="text-neutral-900 hover:text-purple-700 font-medium"
                          >
                            {truncate(c.approfondimentoTitolo, 80)}
                          </Link>
                        ) : (
                          <span className="text-neutral-400 italic">#{c.approfondimentoId}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600">
                        {c.createdBy ?? "—"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <FieldBadge label="titolo"    changed={c.titoloChanged} />
                          <FieldBadge label="contenuto" changed={c.contenutoChanged} />
                          <FieldBadge label="fonte"     changed={c.fonteChanged} />
                          <FieldBadge label="autori"    changed={c.autoriChanged} />
                          <FieldBadge label="data"      changed={c.dataChanged} />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-neutral-600 max-w-[280px]">
                        {noteText ? truncate(noteText, 100) : <span className="text-neutral-400 italic">—</span>}
                      </td>
                      <td className="px-3 py-3 text-neutral-400">
                        <span className="text-lg leading-none">{isExpanded ? "▾" : "▸"}</span>
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-neutral-50/80 border-t border-neutral-100">
                        <td colSpan={6} className="px-6 py-4">
                          <div className="space-y-3">
                            {noteText && (
                              <div className="rounded border border-amber-200 bg-amber-50 px-3 py-2">
                                <div className="text-[10px] uppercase font-semibold text-amber-700 tracking-wider">
                                  Nota dell&apos;editore
                                </div>
                                <div className="text-sm text-amber-900 mt-1 whitespace-pre-wrap">
                                  {noteText}
                                </div>
                              </div>
                            )}
                            <div className="rounded border border-neutral-200 bg-white">
                              <DiffRow label="titolo"    aiValue={c.aiTitolo}    corrValue={c.correctedTitolo}    changed={c.titoloChanged} />
                              <DiffRow label="autori"    aiValue={c.aiAutori}    corrValue={c.correctedAutori}    changed={c.autoriChanged} />
                              <DiffRow label="data"      aiValue={c.aiData}      corrValue={c.correctedData}      changed={c.dataChanged} />
                              <DiffRow label="fonte"     aiValue={c.aiFonte}     corrValue={c.correctedFonte}     changed={c.fonteChanged} />
                              <DiffRow label="contenuto" aiValue={c.aiContenuto} corrValue={c.correctedContenuto} changed={c.contenutoChanged} html />
                            </div>
                            {c.aiProvider && (
                              <div className="text-[10px] text-neutral-400">
                                Provider AI originale: <code>{c.aiProvider}</code>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* ── Pagination ───────────────────────── */}
      {!loading && !error && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <div className="text-xs text-neutral-500">
            Mostrando {items.length} di {totalItems} correzioni — pagina {page + 1} di {totalPages}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
              className="px-3 py-1.5 rounded-md text-xs font-medium border border-neutral-200 bg-white disabled:opacity-40 hover:bg-neutral-50"
            >
              ← Precedente
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
              className="px-3 py-1.5 rounded-md text-xs font-medium border border-neutral-200 bg-white disabled:opacity-40 hover:bg-neutral-50"
            >
              Successiva →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
