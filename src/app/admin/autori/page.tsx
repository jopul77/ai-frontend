"use client";

/**
 * Pannello admin per la gestione degli autori esterni.
 *
 * <p><strong>Differenza vs relatori</strong>: gli autori NON sono entita'
 * DB editabili. Sono stringhe libere nel campo {@code autori} degli
 * approfondimenti. Questa pagina permette di:</p>
 * <ul>
 *   <li>Vedere la lista distinct degli autori citati (DESC per # articoli)</li>
 *   <li>Settare i topics di override editoriale per ogni autore (V31)</li>
 *   <li>Spegnere la pagina pubblica /approfondimenti/autore/[slug] (V32)</li>
 * </ul>
 *
 * <p>Tutte le modifiche scrivono nella tabella {@code autori_override}.</p>
 */

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

interface AutoreRow {
  nome: string;
  slug: string;
  articleCount: number;
  hubEnabled: boolean;
}

export default function AdminAutoriPage() {
  const [autori, setAutori] = useState<AutoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Stato edit (un autore alla volta)
  const [editSlug, setEditSlug] = useState<string | null>(null);
  const [topicsText, setTopicsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [loadingOverride, setLoadingOverride] = useState(false);

  const load = () => {
    setLoading(true);
    setError(null);
    // adminList vede anche gli autori con hub_enabled=false
    api.autori
      .adminList()
      .then(setAutori)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const startEdit = async (a: AutoreRow) => {
    setEditSlug(a.slug);
    setTopicsText("");
    setLoadingOverride(true);
    setError(null);
    try {
      // Fetch override attuale (topics + hubEnabled). Topics qui sono SOLO
      // l'override manuale, NON l'AI fallback — l'editor vede esattamente
      // cosa ha settato (o lista vuota se non ha mai settato nulla).
      const ov = await api.autori.getOverride(a.slug);
      setTopicsText(ov.topics.join("\n"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore lettura override");
      setTopicsText("");
    } finally {
      setLoadingOverride(false);
    }
  };

  const saveTopics = async (slug: string) => {
    setSaving(true);
    setError(null);
    try {
      const parsed = Array.from(new Set(
        topicsText
          .split("\n")
          .map((t) => t.trim().toLowerCase())
          .filter((t) => t.length > 0 && t.length <= 80),
      ));
      await api.autori.setTopicsOverride(slug, parsed);
      setEditSlug(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore salvataggio");
    } finally {
      setSaving(false);
    }
  };

  /** Quick toggle hub_enabled (1 click, no edit mode). */
  const toggleHub = async (a: AutoreRow) => {
    const newValue = !a.hubEnabled;
    if (!newValue && !confirm(
      `Disabilitare la pagina pubblica di "${a.nome}"?\n\n` +
      `La pagina /approfondimenti/autore/${a.slug} ritornera' 404 e sparira' dal sitemap. ` +
      `Riattivabile in qualsiasi momento.`,
    )) return;
    try {
      await api.autori.setHubEnabled(a.slug, newValue);
      // Update locale per evitare refresh completo
      setAutori((prev) =>
        prev.map((x) => (x.slug === a.slug ? { ...x, hubEnabled: newValue } : x)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore toggle");
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-[#1a3a5c]">Autori (esterni)</h2>
        <p className="text-sm text-neutral-500 mt-1">
          Giornalisti, opinionisti e scrittori citati negli approfondimenti.
          Non sono entita' modificabili — puoi solo settare argomenti di override
          editoriale o spegnere la pagina pubblica.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-neutral-500 py-8 text-center">Caricamento autori…</div>
      ) : autori.length === 0 ? (
        <div className="text-sm text-neutral-500 py-8 text-center">Nessun autore in archivio</div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-neutral-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-neutral-50 border-b border-neutral-200">
              <tr className="text-left text-xs font-semibold text-neutral-700 uppercase tracking-wider">
                <th className="px-4 py-3">Nome</th>
                <th className="px-4 py-3 hidden sm:table-cell">Slug</th>
                <th className="px-4 py-3 text-center">Articoli</th>
                <th className="px-4 py-3 hidden lg:table-cell">Argomenti (override)</th>
                <th className="px-4 py-3 text-center">Pubblica</th>
                <th className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {autori.map((a) => (
                <tr key={a.slug} className={editSlug === a.slug ? "bg-amber-50/50" : "hover:bg-neutral-50"}>
                  <td className="px-4 py-3 font-medium text-neutral-800">{a.nome}</td>
                  <td className="px-4 py-3 hidden sm:table-cell text-neutral-500 font-mono text-xs">
                    {a.slug}
                  </td>
                  <td className="px-4 py-3 text-center text-neutral-600">
                    <span className="inline-block bg-[#1a3a5c]/10 text-[#1a3a5c] px-2 py-0.5 rounded text-xs font-semibold">
                      {a.articleCount}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden lg:table-cell">
                    {editSlug === a.slug ? (
                      <div>
                        {loadingOverride ? (
                          <span className="text-xs text-neutral-500 italic">Caricamento…</span>
                        ) : (
                          <>
                            <textarea
                              value={topicsText}
                              onChange={(e) => setTopicsText(e.target.value)}
                              rows={4}
                              placeholder={"un argomento per riga\nes:\nfede e cultura\ngeopolitica"}
                              className="w-full rounded border border-neutral-300 px-2 py-1 text-xs font-mono leading-relaxed"
                            />
                            <p className="text-[10px] text-neutral-500 mt-1 leading-tight">
                              Vuoto = AI auto-genera dagli articoli. Compilato = override.
                            </p>
                          </>
                        )}
                      </div>
                    ) : (
                      <span className="text-neutral-400 italic text-xs">
                        clicca &quot;Modifica argomenti&quot; per vedere
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => toggleHub(a)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider transition-colors ${
                        a.hubEnabled
                          ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                          : "bg-neutral-200 text-neutral-600 hover:bg-neutral-300"
                      }`}
                      title={
                        a.hubEnabled
                          ? "Pagina pubblica ATTIVA — click per spegnere"
                          : "Pagina pubblica SPENTA (404) — click per riattivare"
                      }
                    >
                      {a.hubEnabled ? "ON" : "OFF"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {editSlug === a.slug ? (
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => saveTopics(a.slug)}
                          disabled={saving || loadingOverride}
                          className="text-green-700 hover:text-green-900 font-medium text-xs uppercase disabled:opacity-50"
                        >
                          {saving ? "Salvataggio…" : "Salva"}
                        </button>
                        <button
                          onClick={() => setEditSlug(null)}
                          className="text-neutral-500 hover:text-neutral-700 font-medium text-xs uppercase"
                        >
                          Annulla
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-3 justify-end">
                        <a
                          href={`/approfondimenti/autore/${a.slug}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-neutral-500 hover:text-[#4a90c4] text-xs uppercase"
                          title="Apri pagina pubblica"
                        >
                          Vedi ↗
                        </a>
                        <button
                          onClick={() => startEdit(a)}
                          className="text-[#4a90c4] hover:text-[#1a3a5c] font-medium text-xs uppercase"
                        >
                          Modifica argomenti
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 text-xs text-neutral-500 leading-relaxed bg-neutral-50 rounded-lg p-4">
        <p className="font-semibold mb-2">💡 Note operative</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Argomenti</strong>: se lasci vuoto, il backend AI genera
            automaticamente i topics dai titoli/estratti degli articoli (cache 6h).
            Se compili manualmente, l&apos;AI viene saltata.
          </li>
          <li>
            <strong>Pubblica ON/OFF</strong>: utile per autori anonimi (&quot;A.B.&quot;,
            &quot;redazione&quot;), iniziali o casi sensibili. Quando OFF, la pagina
            ritorna 404, sparisce dal sitemap, ma gli articoli restano normalmente
            consultabili.
          </li>
        </ul>
      </div>
    </div>
  );
}
