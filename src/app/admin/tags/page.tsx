"use client";

import { useEffect, useState } from "react";
import type { TagDto } from "@/lib/api";

export default function AdminTagsPage() {
  const [tags, setTags] = useState<TagDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/cms-api/tags")
      .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
      .then(setTags)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">Tag</h2>
        <span className="text-xs text-neutral-400 bg-neutral-100 px-3 py-1 rounded-full">Sola lettura — gestiti dal backend</span>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>
      )}

      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        <div className="overflow-x-auto"><table className="w-full text-sm min-w-[640px]">
          <thead>
            <tr className="bg-neutral-50 border-b border-neutral-200">
              <th className="text-left px-4 py-3 font-semibold text-neutral-600">ID</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600">Nome</th>
              <th className="text-left px-4 py-3 font-semibold text-neutral-600">Slug</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-neutral-400">Caricamento…</td></tr>
            )}
            {!loading && tags.map((t) => (
              <tr key={t.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                <td className="px-4 py-3 text-neutral-400 text-xs">{t.id}</td>
                <td className="px-4 py-3 font-medium text-neutral-800">{t.name}</td>
                <td className="px-4 py-3 text-neutral-500">{t.slug}</td>
              </tr>
            ))}
            {!loading && tags.length === 0 && (
              <tr><td colSpan={3} className="px-4 py-8 text-center text-neutral-400">Nessun tag</td></tr>
            )}
          </tbody>
        </table></div></div>
    </div>
  );
}

