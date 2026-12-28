"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { pagineDelSito } from "@/lib/site-pages";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import { api } from "@/lib/api";

interface Stats {
  eventi: number;
  approfondimenti: number;
  proposti: number;
  posts: number;
  relatori: number;
  feedbackMedia: number;
}

export default function AdminDashboard() {
  const { storico } = useSitoAdmin();
  const [stats, setStats] = useState<Stats>({ eventi: 0, approfondimenti: 0, proposti: 0, posts: 0, relatori: 0, feedbackMedia: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const fetchCount = async (url: string): Promise<number> => {
        const r = await fetch(url);
        if (!r.ok) throw new Error(`${url}: ${r.status}`);
        const json = await r.json();
        return json.totalItems ?? json.length ?? 0;
      };

      const [ev, ap, po, re, proposed, fbStats] = await Promise.allSettled([
        fetchCount("/cms-api/eventi?size=1"),
        api.approfondimenti.adminAll({ size: 1 }).then(r => r.totalItems ?? 0),
        fetchCount("/cms-api/posts?size=1"),
        fetchCount("/cms-api/relatori"),
        api.approfondimenti.adminAll({ size: 1, status: "PROPOSED" }),
        fetch("/api/cms/ai-feedback/stats").then(r => r.ok ? r.json() : null),
      ]);

      setStats({
        eventi: ev.status === "fulfilled" ? ev.value : 0,
        approfondimenti: ap.status === "fulfilled" ? ap.value : 0,
        posts: po.status === "fulfilled" ? po.value : 0,
        relatori: re.status === "fulfilled" ? re.value : 0,
        proposti: proposed.status === "fulfilled" ? (proposed.value?.totalItems ?? 0) : 0,
        feedbackMedia: fbStats.status === "fulfilled" && fbStats.value ? (fbStats.value.averageRating ?? 0) : 0,
      });

      setLoading(false);
    }
    load();
  }, []);

  const cards = [
    { label: storico ? "Eventi" : "Attività", count: stats.eventi, href: "/admin/eventi", color: "bg-blue-500" },
    { label: storico ? "Approfondimenti" : "News", count: stats.approfondimenti, href: "/admin/approfondimenti", color: "bg-emerald-500" },
    { label: "Post", count: stats.posts, href: "/admin/posts", color: "bg-orange-500" },
    { label: "Pagine del sito", count: pagineDelSito(storico).length, href: "/admin/pagine", color: "bg-violet-500" },
    { label: "Relatori", count: stats.relatori, href: "/admin/relatori", color: "bg-cyan-500" },
    // Sul sito del consigliere non ci sono post: le schede mostrano solo ciò che esiste.
  ].filter((c) => storico || c.label !== "Post");

  return (
    <div>
      <h2 className="text-2xl font-bold text-[#1a3a5c] mb-6">{storico ? "Dashboard" : "Inizio"}</h2>

      {/* Alert proposti */}
      {!loading && stats.proposti > 0 && (
        <Link href="/admin/approfondimenti?status=PROPOSED"
          className="flex items-center gap-3 bg-amber-50 border border-amber-200 rounded-xl px-5 py-4 mb-6 hover:bg-amber-100 transition-colors">
          {storico && <span className="text-2xl">📋</span>}
          <div className="flex-1">
            <p className="text-sm font-semibold text-amber-800">
              {storico ? `${stats.proposti} approfondiment${stats.proposti === 1 ? "o proposto" : "i proposti"} da revisionare` : `${stats.proposti} news da rivedere`}
            </p>
            <p className="text-xs text-amber-600 mt-0.5">Ricevuti via WhatsApp — clicca per revisionare</p>
          </div>
          <span className="text-amber-500">→</span>
        </Link>
      )}

      {/* Stat cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 mb-10">
        {cards.map((c) => (
          <Link
            key={c.label}
            href={c.href}
            className="bg-white rounded-xl border border-neutral-200 p-5 hover:shadow-md transition-shadow"
          >
            <div className={`w-10 h-10 ${c.color} rounded-lg flex items-center justify-center text-white font-bold text-lg mb-3`}>
              {loading ? "…" : c.count}
            </div>
            <h3 className="font-semibold text-neutral-800 text-sm">{c.label}</h3>
            {storico && <p className="text-xs text-neutral-400 mt-0.5">Gestisci {c.label.toLowerCase()}</p>}
          </Link>
        ))}
      </div>

      {/* Feedback AI summary */}
      {!loading && stats.feedbackMedia > 0 && (
        <div className="bg-white rounded-xl border border-neutral-200 p-5 mb-8">
          <div className="flex items-center gap-3">
            {storico && <span className="text-2xl">🤖</span>}
            <div>
              <p className="text-sm font-semibold text-neutral-800">{storico ? "AI Feedback" : "Giudizi sui testi proposti"}</p>
              <p className="text-xs text-neutral-500">
                Valutazione media: <span className="text-amber-500 font-semibold">{stats.feedbackMedia.toFixed(1)} / 5 ★</span>
              </p>
            </div>
            <Link href="/admin/ai-feedback" className="ml-auto text-xs text-[#4a90c4] font-medium hover:text-[#1a3a5c]">
              Vedi dettagli →
            </Link>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <h3 className="text-lg font-semibold text-neutral-700 mb-3">Azioni rapide</h3>
      <div className="flex flex-wrap gap-3">
        {stats.proposti > 0 && (
          <Link
            href="/admin/approfondimenti"
            className="inline-flex items-center gap-2 bg-amber-500 text-white px-4 py-2.5 rounded-lg hover:bg-amber-600 transition-colors text-sm font-medium"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            </svg>
            Revisiona proposti ({stats.proposti})
          </Link>
        )}
        <Link
          href="/admin/eventi/new"
          className="inline-flex items-center gap-2 bg-[#1a3a5c] text-white px-4 py-2.5 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-medium"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          {storico ? "Nuovo evento" : "Nuova attività"}
        </Link>
        <Link
          href="/admin/approfondimenti/new"
          className="inline-flex items-center gap-2 bg-emerald-600 text-white px-4 py-2.5 rounded-lg hover:bg-emerald-700 transition-colors text-sm font-medium"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          {storico ? "Nuovo approfondimento" : "Nuova news"}
        </Link>
        {storico && <Link
          href="/admin/posts/new"
          className="inline-flex items-center gap-2 bg-orange-600 text-white px-4 py-2.5 rounded-lg hover:bg-orange-700 transition-colors text-sm font-medium"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          Nuovo post
        </Link>}
      </div>
    </div>
  );
}
