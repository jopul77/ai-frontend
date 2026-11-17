"use client";

import { Fragment, useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import type { AiFeedbackDto, AiFeedbackStats } from "@/lib/api";
import { ScoreBreakdown } from "@/components/admin/ScoreBreakdown";

type SortField = "createdAt" | "rating" | "autoScore";
type SortDir = "asc" | "desc";
type VersionFilter = "all" | "v2" | "v1" | "needs-review";

const SOURCE_BADGE: Record<string, { label: string; bg: string; text: string }> = {
  AI_SUGGESTION: { label: "🤖 AI", bg: "bg-purple-100", text: "text-purple-700" },
  AI:            { label: "🤖 AI", bg: "bg-purple-100", text: "text-purple-700" },
  TEXT_EXTRACT:  { label: "📰 Estratto", bg: "bg-amber-100", text: "text-amber-700" },
  EXTRACT:       { label: "📰 Estratto", bg: "bg-amber-100", text: "text-amber-700" },
  MANUAL:        { label: "✏️ Manuale", bg: "bg-blue-100", text: "text-blue-700" },
};

function SourceBadge({ source }: { source: string | null | undefined }) {
  if (!source) return null;
  const b = SOURCE_BADGE[source] ?? { label: source, bg: "bg-neutral-100", text: "text-neutral-600" };
  return <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${b.bg} ${b.text}`}>{b.label}</span>;
}

function AccuracyDot({ ok }: { ok: boolean | null | undefined }) {
  if (ok === null || ok === undefined) return null;
  return ok
    ? <span className="text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-semibold">✓</span>
    : <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-semibold">✕</span>;
}

export default function AdminAiFeedbackPage() {
  const [feedback, setFeedback] = useState<AiFeedbackDto[]>([]);
  const [stats, setStats] = useState<AiFeedbackStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [ratingFilter, setRatingFilter] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [sortField, setSortField] = useState<SortField>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [versionFilter, setVersionFilter] = useState<VersionFilter>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [groupByApprofondimento, setGroupByApprofondimento] = useState(true);
  const [expandedGroupId, setExpandedGroupId] = useState<number | null>(null);

  const PAGE_SIZE = 15;
  const [page, setPage] = useState(0);

  useEffect(() => {
    Promise.allSettled([
      api.aiFeedback.list(),
      api.aiFeedback.stats(),
    ]).then(([fbRes, statsRes]) => {
      if (fbRes.status === "fulfilled") setFeedback(fbRes.value);
      if (statsRes.status === "fulfilled") setStats(statsRes.value);
      if (fbRes.status === "rejected" && statsRes.status === "rejected") {
        setError("Impossibile caricare i dati AI Feedback");
      }
    }).finally(() => setLoading(false));
  }, []);

  // Derive best/worst from feedback list client-side
  const { bestCases, worstCases } = useMemo(() => {
    const scored = feedback.filter((f) => f.autoScore != null);
    const sorted = [...scored].sort((a, b) => (b.autoScore ?? 0) - (a.autoScore ?? 0));
    return {
      bestCases: sorted.slice(0, 5),
      worstCases: sorted.length > 5 ? sorted.slice(-5).reverse() : [],
    };
  }, [feedback]);

  const filtered = useMemo(() => {
    let items = [...feedback];
    if (ratingFilter !== null) items = items.filter((f) => f.rating === ratingFilter);
    if (versionFilter === "v2")           items = items.filter((f) => f.scoringVersion === "v2");
    else if (versionFilter === "v1")      items = items.filter((f) => f.scoringVersion === "v1");
    else if (versionFilter === "needs-review") items = items.filter((f) => f.requiresReview === true);
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      items = items.filter((f) =>
        f.approfondimentoTitolo?.toLowerCase().includes(q) ||
        f.notes?.toLowerCase().includes(q) ||
        f.createdBy?.toLowerCase().includes(q)
      );
    }
    items.sort((a, b) => {
      let cmp = 0;
      if (sortField === "rating") cmp = a.rating - b.rating;
      else if (sortField === "autoScore") cmp = (a.autoScore ?? 0) - (b.autoScore ?? 0);
      else cmp = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortDir === "desc" ? -cmp : cmp;
    });
    return items;
  }, [feedback, ratingFilter, versionFilter, searchQuery, sortField, sortDir]);

  // Counters for version filter chips
  const counters = useMemo(() => {
    let v2 = 0, v1 = 0, needsReview = 0;
    for (const f of feedback) {
      if (f.scoringVersion === "v2") v2++;
      else if (f.scoringVersion === "v1") v1++;
      if (f.requiresReview) needsReview++;
    }
    return { v2, v1, needsReview, all: feedback.length };
  }, [feedback]);

  // Group filtered feedback by approfondimentoId. Each group keeps its items
  // sorted by createdAt desc (most recent first → "latest" surfaces in the
  // collapsed row). Group-level sort uses the same field as the flat sort but
  // applied to the latest item of each group (so "sort by date" ranks groups
  // by recency, "sort by rating" by the most recent rating, etc.).
  const grouped = useMemo(() => {
    const map = new Map<number, AiFeedbackDto[]>();
    for (const f of filtered) {
      const arr = map.get(f.approfondimentoId) ?? [];
      arr.push(f);
      map.set(f.approfondimentoId, arr);
    }
    const groups = Array.from(map.entries()).map(([id, items]) => {
      const sorted = [...items].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      const latest = sorted[0];
      const validScores = items.filter((i) => i.autoScore != null).map((i) => i.autoScore as number);
      const avgAutoScore =
        validScores.length > 0 ? validScores.reduce((s, v) => s + v, 0) / validScores.length : null;
      const avgRating = items.reduce((s, i) => s + i.rating, 0) / items.length;
      return {
        approfondimentoId: id,
        titolo: latest.approfondimentoTitolo,
        slug: latest.approfondimentoSlug,
        items: sorted,
        latest,
        hasRequiresReview: items.some((i) => i.requiresReview === true),
        averageRating: avgRating,
        averageAutoScore: avgAutoScore,
      };
    });
    groups.sort((a, b) => {
      let cmp = 0;
      if (sortField === "rating") cmp = a.latest.rating - b.latest.rating;
      else if (sortField === "autoScore") cmp = (a.latest.autoScore ?? 0) - (b.latest.autoScore ?? 0);
      else cmp = new Date(a.latest.createdAt).getTime() - new Date(b.latest.createdAt).getTime();
      return sortDir === "desc" ? -cmp : cmp;
    });
    return groups;
  }, [filtered, sortField, sortDir]);

  const totalPages = Math.ceil(
    (groupByApprofondimento ? grouped.length : filtered.length) / PAGE_SIZE
  );
  const paginated = filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const paginatedGroups = grouped.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const toggleSort = (field: SortField) => {
    if (sortField === field) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortField(field); setSortDir("desc"); }
    setPage(0);
  };

  const sortIcon = (field: SortField) => {
    if (sortField !== field) return "↕";
    return sortDir === "asc" ? "↑" : "↓";
  };

  const renderStars = (rating: number) => {
    // Backend rating is 1-10, map to 5 stars
    const stars = Math.round(rating / 2);
    return "★".repeat(Math.max(0, Math.min(5, stars))) + "☆".repeat(Math.max(0, 5 - stars));
  };
  const scoreColor = (s: number) => s >= 7 ? "text-emerald-600" : s >= 4 ? "text-amber-600" : "text-red-600";

  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">AI Feedback & Performance</h2>

      {error && <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}

      {/* Stats cards */}
      {stats && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-neutral-200 p-4">
            <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Totale feedback</div>
            <div className="text-2xl font-bold text-[#1a3a5c]">{stats.totalFeedback}</div>
          </div>
          <div className="bg-white rounded-xl border border-neutral-200 p-4">
            <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Valutazione media</div>
            <div className="text-2xl font-bold text-amber-500">
              {stats.averageRating ? (stats.averageRating / 2).toFixed(1) : "—"} <span className="text-base text-neutral-400">/ 5 ★</span>
            </div>
          </div>
          <div className="bg-white rounded-xl border border-neutral-200 p-4">
            <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">Auto Score medio</div>
            <div className={`text-2xl font-bold ${stats.averageAutoScore != null ? scoreColor(Number(stats.averageAutoScore)) : "text-neutral-300"}`}>
              {stats.averageAutoScore != null ? Number(stats.averageAutoScore).toFixed(1) : "—"} <span className="text-base text-neutral-400">/ 10</span>
            </div>
          </div>
          {stats.dateAccuracy && (
            <div className="bg-white rounded-xl border border-neutral-200 p-4">
              <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">📅 Date corrette</div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-emerald-600">{stats.dateAccuracy.correct}</span>
                <span className="text-neutral-400">/</span>
                <span className="text-lg text-red-500">{stats.dateAccuracy.wrong}</span>
              </div>
              {(stats.dateAccuracy.correct + stats.dateAccuracy.wrong) > 0 && (
                <div className="mt-1.5 h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{
                    width: `${(stats.dateAccuracy.correct / (stats.dateAccuracy.correct + stats.dateAccuracy.wrong)) * 100}%`
                  }} />
                </div>
              )}
            </div>
          )}
          {stats.authorAccuracy && (
            <div className="bg-white rounded-xl border border-neutral-200 p-4">
              <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-1">👤 Autori corretti</div>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-emerald-600">{stats.authorAccuracy.correct}</span>
                <span className="text-neutral-400">/</span>
                <span className="text-lg text-red-500">{stats.authorAccuracy.wrong}</span>
              </div>
              {(stats.authorAccuracy.correct + stats.authorAccuracy.wrong) > 0 && (
                <div className="mt-1.5 h-2 bg-neutral-100 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-400 rounded-full" style={{
                    width: `${(stats.authorAccuracy.correct / (stats.authorAccuracy.correct + stats.authorAccuracy.wrong)) * 100}%`
                  }} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Rating distribution */}
      {stats && (
        <div className="bg-white rounded-xl border border-neutral-200 p-4 mb-8">
          <div className="text-xs font-semibold text-neutral-400 uppercase tracking-wider mb-3">Distribuzione Stelle</div>
          <div className="space-y-1.5 max-w-md">
            {[5, 4, 3, 2, 1].map((n) => {
              const count = stats.ratingDistribution?.[String(n)] ?? 0;
              const pct = stats.totalFeedback > 0 ? (count / stats.totalFeedback) * 100 : 0;
              return (
                <button key={n} onClick={() => { setRatingFilter(ratingFilter === n ? null : n); setPage(0); }}
                  className={`flex items-center gap-2 text-xs w-full rounded px-2 py-1 transition-colors ${ratingFilter === n ? "bg-amber-50 border border-amber-200" : "hover:bg-neutral-50"}`}>
                  <span className="w-3 text-right font-semibold text-neutral-600">{n}</span>
                  <span className="text-amber-400">★</span>
                  <div className="flex-1 bg-neutral-100 rounded-full h-2">
                    <div className="bg-amber-400 h-2 rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="w-8 text-right font-semibold text-neutral-500">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Best & Worst Cases */}
      {(bestCases.length > 0 || worstCases.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {bestCases.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-emerald-700 mb-2 flex items-center gap-1.5">🏆 Migliori Performance AI</h3>
              <div className="space-y-2">
                {bestCases.map((fb) => (
                  <Link key={fb.id} href={`/admin/approfondimenti/${fb.approfondimentoId}/edit`}
                    className="block bg-emerald-50 border border-emerald-200 rounded-lg p-3 hover:bg-emerald-100 transition-colors">
                    <div className="font-medium text-sm text-neutral-800 truncate">{fb.approfondimentoTitolo || `#${fb.approfondimentoId}`}</div>
                    <div className="flex items-center gap-2 mt-1.5 text-xs flex-wrap">
                      <span className="font-bold text-emerald-700">Auto: {fb.autoScore?.toFixed(1)}/10</span>
                      {fb.combinedScore != null && <span className="text-blue-600 font-semibold">Comb: {fb.combinedScore.toFixed(1)}/10</span>}
                      <span className="flex items-center gap-1">Data <AccuracyDot ok={fb.dateAccuracy} /></span>
                      <span className="flex items-center gap-1">Autori <AccuracyDot ok={fb.authorAccuracy} /></span>
                      <SourceBadge source={fb.descriptionSource} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {worstCases.length > 0 && (
            <div>
              <h3 className="text-sm font-bold text-red-700 mb-2 flex items-center gap-1.5">⚠ Peggiori Performance AI</h3>
              <div className="space-y-2">
                {worstCases.map((fb) => (
                  <Link key={fb.id} href={`/admin/approfondimenti/${fb.approfondimentoId}/edit`}
                    className="block bg-red-50 border border-red-200 rounded-lg p-3 hover:bg-red-100 transition-colors">
                    <div className="font-medium text-sm text-neutral-800 truncate">{fb.approfondimentoTitolo || `#${fb.approfondimentoId}`}</div>
                    <div className="flex items-center gap-2 mt-1.5 text-xs flex-wrap">
                      <span className="font-bold text-red-700">Auto: {fb.autoScore?.toFixed(1)}/10</span>
                      {fb.combinedScore != null && <span className="text-blue-600 font-semibold">Comb: {fb.combinedScore.toFixed(1)}/10</span>}
                      <span className="flex items-center gap-1">Data <AccuracyDot ok={fb.dateAccuracy} /></span>
                      <span className="flex items-center gap-1">Autori <AccuracyDot ok={fb.authorAccuracy} /></span>
                      <SourceBadge source={fb.descriptionSource} />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3 mb-4">
        <input type="text" placeholder="Cerca per titolo, note o autore…" value={searchQuery}
          onChange={(e) => { setSearchQuery(e.target.value); setPage(0); }}
          // w-full su mobile per usare tutto lo spazio sotto 320px (Galaxy
          // Fold chiuso, Android piccoli). Da sm in su torna a min 200px per
          // evitare che si schiacci accanto ai chip di filtro.
          // Cfr. AUDIT_MOBILE_ADMIN.md fix #7.
          className="flex-1 w-full sm:min-w-[200px] rounded-lg border border-neutral-200 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none" />

        {/* Version / review filter chips — scroll horizontally on mobile if they overflow */}
        <div className="flex items-center gap-1 text-xs overflow-x-auto max-w-full -mx-1 px-1 pb-1 sm:pb-0">
          {([
            { key: "all",          label: "Tutti",      count: counters.all,        tone: "neutral" },
            { key: "v2",           label: "v2",         count: counters.v2,         tone: "indigo"  },
            { key: "v1",           label: "v1 legacy",  count: counters.v1,         tone: "slate"   },
            { key: "needs-review", label: "⚠ Revisione", count: counters.needsReview, tone: "amber" },
          ] as { key: VersionFilter; label: string; count: number; tone: string }[]).map((chip) => {
            const active = versionFilter === chip.key;
            const palette: Record<string, { on: string; off: string }> = {
              neutral: { on: "bg-neutral-800 text-white border-neutral-800",       off: "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400" },
              indigo:  { on: "bg-indigo-600 text-white border-indigo-600",         off: "bg-white text-indigo-700 border-indigo-200 hover:border-indigo-400" },
              slate:   { on: "bg-slate-600 text-white border-slate-600",           off: "bg-white text-slate-600 border-slate-200 hover:border-slate-400" },
              amber:   { on: "bg-amber-500 text-white border-amber-500",           off: "bg-white text-amber-700 border-amber-200 hover:border-amber-400" },
            };
            const p = palette[chip.tone] ?? palette.neutral;
            return (
              <button key={chip.key}
                onClick={() => { setVersionFilter(chip.key); setPage(0); }}
                className={`px-2.5 py-1.5 rounded-lg border font-medium transition-colors ${active ? p.on : p.off}`}>
                {chip.label}
                <span className={`ml-1.5 inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full text-[10px] font-bold ${
                  active ? "bg-white/20 text-white" : "bg-neutral-100 text-neutral-500"
                }`}>{chip.count}</span>
              </button>
            );
          })}
        </div>

        {ratingFilter !== null && (
          <button onClick={() => { setRatingFilter(null); setPage(0); }}
            className="text-xs bg-amber-100 text-amber-700 px-2.5 py-1.5 rounded-lg font-medium flex items-center gap-1">
            {ratingFilter} ★ <span className="text-amber-500">✕</span>
          </button>
        )}

        {/* Grouping toggle */}
        <button
          onClick={() => { setGroupByApprofondimento((g) => !g); setPage(0); setExpandedGroupId(null); setExpandedId(null); }}
          className={`text-xs px-2.5 py-1.5 rounded-lg font-medium border transition-colors flex items-center gap-1.5 ${
            groupByApprofondimento
              ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
              : "bg-white text-neutral-600 border-neutral-200 hover:border-neutral-400"
          }`}
          title={groupByApprofondimento ? "Disattiva raggruppamento" : "Raggruppa per approfondimento"}>
          <span>{groupByApprofondimento ? "⊟" : "≡"}</span>
          {groupByApprofondimento ? "Raggruppato" : "Vista piatta"}
        </button>

        <span className="text-xs text-neutral-400">
          {groupByApprofondimento
            ? `${grouped.length} approfondiment${grouped.length === 1 ? "o" : "i"} · ${filtered.length} feedback`
            : `${filtered.length} risultat${filtered.length === 1 ? "o" : "i"}`}
        </span>
      </div>

      {/* Feedback list */}
      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[320px]">
          <thead>
            <tr className="bg-neutral-50 border-b border-neutral-200">
              <th className="w-8 px-2 py-3" />
              <th className="text-left px-4 py-3 font-semibold text-neutral-600">Approfondimento</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden sm:table-cell cursor-pointer select-none hover:text-[#1a3a5c]"
                onClick={() => toggleSort("rating")}>Valutazione {sortIcon("rating")}</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden sm:table-cell cursor-pointer select-none hover:text-[#1a3a5c]"
                onClick={() => toggleSort("autoScore")}>AI Score {sortIcon("autoScore")}</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden md:table-cell">Note</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600 hidden lg:table-cell cursor-pointer select-none hover:text-[#1a3a5c]"
                onClick={() => toggleSort("createdAt")}>Data {sortIcon("createdAt")}</th>
            </tr>
          </thead>
          <tbody>
            {loading && <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-400">Caricamento…</td></tr>}

            {/* GROUPED VIEW — una riga per approfondimento, espandibile */}
            {!loading && groupByApprofondimento && paginatedGroups.map((group) => {
              const isExpanded = expandedGroupId === group.approfondimentoId;
              const latest = group.latest;
              const isLatestV2 = latest.scoringVersion === "v2";
              const hasMultiple = group.items.length > 1;
              return (
                <Fragment key={`g-${group.approfondimentoId}`}>
                  <tr className={`border-b border-neutral-100 hover:bg-neutral-50 ${group.hasRequiresReview ? "bg-amber-50/40" : ""}`}>
                    <td className="px-2 py-3 align-top">
                      <button
                        onClick={() => setExpandedGroupId(isExpanded ? null : group.approfondimentoId)}
                        className="w-6 h-6 rounded border border-neutral-200 text-neutral-500 hover:bg-neutral-100 hover:border-neutral-400 transition-colors flex items-center justify-center text-xs"
                        aria-label={isExpanded ? "Comprimi gruppo" : "Espandi gruppo"}
                        title={isExpanded ? "Comprimi gruppo" : "Espandi gruppo"}>
                        {isExpanded ? "▾" : "▸"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      {group.slug ? (
                        <Link href={`/admin/approfondimenti/${group.approfondimentoId}/edit`}
                          className="font-medium text-[#4a90c4] hover:text-[#1a3a5c] transition-colors">
                          {group.titolo || `#${group.approfondimentoId}`}
                        </Link>
                      ) : (
                        <span className="font-medium text-neutral-800">{group.titolo || `#${group.approfondimentoId}`}</span>
                      )}
                      <div className="flex gap-1.5 mt-1 flex-wrap items-center">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                          hasMultiple ? "bg-blue-100 text-blue-700 border border-blue-200" : "bg-neutral-100 text-neutral-500"
                        }`}>
                          {group.items.length} feedback
                        </span>
                        <SourceBadge source={latest.descriptionSource} />
                        {latest.scoringVersion && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                            isLatestV2 ? "bg-indigo-100 text-indigo-700" : "bg-neutral-200 text-neutral-600"
                          }`}>{latest.scoringVersion}</span>
                        )}
                        {group.hasRequiresReview && (
                          <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-semibold border border-amber-200">
                            ⚠ Revisione
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-amber-400">{renderStars(Math.round(group.averageRating))}</span>
                      <span className="text-[10px] text-neutral-400 ml-1">
                        {hasMultiple ? `media ${(group.averageRating / 2).toFixed(1)}/5` : `(${latest.rating}/10)`}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {group.hasRequiresReview ? (
                        <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-semibold">N/A</span>
                      ) : group.averageAutoScore != null ? (
                        <>
                          <span className={`font-bold ${scoreColor(group.averageAutoScore)}`}>
                            {group.averageAutoScore.toFixed(1)}
                          </span>
                          {hasMultiple && <span className="text-[10px] text-neutral-400 ml-1">media</span>}
                        </>
                      ) : <span className="text-neutral-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-neutral-500 hidden md:table-cell truncate max-w-[200px]">
                      {latest.notes || "—"}
                    </td>
                    <td className="px-4 py-3 text-neutral-400 hidden lg:table-cell text-xs">
                      {latest.createdAt ? new Date(latest.createdAt).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                    </td>
                  </tr>
                  {isExpanded && group.items.map((fb, idx) => {
                    const isV2 = fb.scoringVersion === "v2";
                    return (
                      <tr key={`g-${group.approfondimentoId}-fb-${fb.id}`}
                          className={`border-b border-neutral-100 bg-neutral-50/60 ${idx === 0 ? "border-t border-t-neutral-200" : ""}`}>
                        <td className="px-2 py-3"></td>
                        <td colSpan={5} className="px-4 py-4">
                          <div className="flex items-start gap-2 mb-2 flex-wrap">
                            <span className="text-[10px] text-neutral-400 font-mono">#{fb.id}</span>
                            <SourceBadge source={fb.descriptionSource} />
                            {fb.scoringVersion && (
                              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                                isV2 ? "bg-indigo-100 text-indigo-700" : "bg-neutral-200 text-neutral-600"
                              }`}>{fb.scoringVersion}</span>
                            )}
                            {fb.requiresReview && (
                              <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-semibold border border-amber-200">
                                ⚠ Revisione
                              </span>
                            )}
                            <span className="text-amber-400 text-xs">{renderStars(fb.rating)}</span>
                            <span className="text-[10px] text-neutral-400">({fb.rating}/10)</span>
                            {!fb.requiresReview && fb.autoScore != null && (
                              <span className={`text-xs font-bold ${scoreColor(fb.autoScore)}`}>
                                {fb.autoScore.toFixed(1)}/10
                              </span>
                            )}
                            {fb.dateAccuracy === false && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-semibold">Data ✕</span>}
                            {fb.dateAccuracy === true  && <span className="text-[10px] bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded font-semibold">Data ✓</span>}
                            {fb.authorAccuracy === false && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-semibold">Autori ✕</span>}
                            {fb.authorAccuracy === true  && <span className="text-[10px] bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded font-semibold">Autori ✓</span>}
                            <span className="ml-auto text-[10px] text-neutral-400">
                              {fb.createdAt ? new Date(fb.createdAt).toLocaleString("it-IT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}
                            </span>
                            {fb.createdBy && <span className="text-[10px] text-neutral-500">· {fb.createdBy}</span>}
                          </div>
                          {fb.notes && (
                            <div className="text-xs text-neutral-600 mb-2 italic border-l-2 border-neutral-300 pl-2">
                              {fb.notes}
                            </div>
                          )}
                          <div className="max-w-2xl">
                            <ScoreBreakdown feedback={fb} compact />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </Fragment>
              );
            })}

            {/* FLAT VIEW — una riga per feedback */}
            {!loading && !groupByApprofondimento && paginated.map((fb) => {
              const isExpanded = expandedId === fb.id;
              const isV2 = fb.scoringVersion === "v2";
              return (
                <Fragment key={fb.id}>
                  <tr className={`border-b border-neutral-100 hover:bg-neutral-50 ${fb.requiresReview ? "bg-amber-50/40" : ""}`}>
                    <td className="px-2 py-3 align-top">
                      <button
                        onClick={() => setExpandedId(isExpanded ? null : fb.id)}
                        className="w-6 h-6 rounded border border-neutral-200 text-neutral-500 hover:bg-neutral-100 hover:border-neutral-400 transition-colors flex items-center justify-center text-xs"
                        aria-label={isExpanded ? "Nascondi breakdown" : "Mostra breakdown"}
                        title={isExpanded ? "Nascondi breakdown" : "Mostra breakdown"}>
                        {isExpanded ? "▾" : "▸"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      {fb.approfondimentoSlug ? (
                        <Link href={`/admin/approfondimenti/${fb.approfondimentoId}/edit`}
                          className="font-medium text-[#4a90c4] hover:text-[#1a3a5c] transition-colors">
                          {fb.approfondimentoTitolo || `#${fb.approfondimentoId}`}
                        </Link>
                      ) : (
                        <span className="font-medium text-neutral-800">{fb.approfondimentoTitolo || `#${fb.approfondimentoId}`}</span>
                      )}
                      <div className="flex gap-1.5 mt-1 flex-wrap">
                        <SourceBadge source={fb.descriptionSource} />
                        {fb.scoringVersion && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold ${
                            isV2 ? "bg-indigo-100 text-indigo-700" : "bg-neutral-200 text-neutral-600"
                          }`}>{fb.scoringVersion}</span>
                        )}
                        {fb.requiresReview && (
                          <span className="text-[10px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-semibold border border-amber-200">
                            ⚠ Revisione
                          </span>
                        )}
                        {fb.dateAccuracy === false && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-semibold">Data ✕</span>}
                        {fb.dateAccuracy === true && <span className="text-[10px] bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded font-semibold">Data ✓</span>}
                        {fb.authorAccuracy === false && <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-semibold">Autori ✕</span>}
                        {fb.authorAccuracy === true && <span className="text-[10px] bg-emerald-100 text-emerald-600 px-1.5 py-0.5 rounded font-semibold">Autori ✓</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-amber-400">{renderStars(fb.rating)}</span>
                      <span className="text-[10px] text-neutral-400 ml-1">({fb.rating}/10)</span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      {fb.requiresReview ? (
                        <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-semibold">N/A</span>
                      ) : fb.autoScore != null ? (
                        <span className={`font-bold ${scoreColor(fb.autoScore)}`}>{fb.autoScore.toFixed(1)}</span>
                      ) : <span className="text-neutral-300">—</span>}
                      {!fb.requiresReview && fb.combinedScore != null && (
                        <span className="text-xs text-neutral-400 ml-1">/ {fb.combinedScore.toFixed(1)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-500 hidden md:table-cell truncate max-w-[200px]">{fb.notes || "—"}</td>
                    <td className="px-4 py-3 text-neutral-400 hidden lg:table-cell text-xs">
                      {fb.createdAt ? new Date(fb.createdAt).toLocaleDateString("it-IT", { day: "numeric", month: "short", year: "numeric" }) : "—"}
                    </td>
                  </tr>
                  {isExpanded && (
                    <tr className="border-b border-neutral-100 bg-neutral-50/60">
                      <td colSpan={6} className="px-4 py-4">
                        <div className="max-w-2xl">
                          <ScoreBreakdown feedback={fb} />
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}

            {!loading && ((groupByApprofondimento && grouped.length === 0) || (!groupByApprofondimento && filtered.length === 0)) && (
              <tr><td colSpan={6} className="px-4 py-8 text-center text-neutral-400">Nessun feedback trovato</td></tr>
            )}
          </tbody>
        </table></div></div>

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 mt-4">
          <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}
            className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30">← Precedente</button>
          <span className="text-sm text-neutral-500">Pagina {page + 1} di {totalPages}</span>
          <button disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}
            className="px-3 py-1.5 rounded border border-neutral-200 text-sm disabled:opacity-30">Successiva →</button>
        </div>
      )}
    </div>
  );
}
