"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { api, type PageInput } from "@/lib/api";
import { PageBuilderEditor } from "@/components/admin/builder/PageBuilderEditor";
import { isBlockContent, serializeBlocks } from "@/components/admin/builder/types";
import { PageRenderer } from "@/components/PageRenderer";
import { pagineDelSito, RESERVED_SLUGS } from "@/lib/site-pages";
import { useSitoAdmin } from "@/components/admin/SitoAdmin";
import { getDefaultBlocks } from "@/lib/default-page-blocks";

type EditorTab = "edit" | "preview";

interface PageForm {
  title: string;
  slug: string;
  content: string;
  status: string;
}

const EMPTY: PageForm = {
  title: "",
  slug: "",
  content: "",
  status: "publish",
};

export function PageEditor({ slug }: { slug?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<PageForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(!!slug);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [editorReady, setEditorReady] = useState(!slug);
  const [tab, setTab] = useState<EditorTab>("edit");
  const [isNewPage, setIsNewPage] = useState(false);
  /** Incrementando questa chiave forziamo il re-mount del PageBuilderEditor */
  const [editorKey, setEditorKey] = useState(0);

  const { storico } = useSitoAdmin();
  const sitePage = slug ? pagineDelSito(storico).find((p) => p.slug === slug) : undefined;
  const isSite = Boolean(sitePage);

  /** Blocchi predefiniti per questa pagina (se esiste un default) */
  // I blocchi predefiniti sono contenuti del sito storico: altrove si parte da zero.
  const defaultBlocks = slug && storico ? getDefaultBlocks(slug) : [];
  const hasDefaults = defaultBlocks.length > 0;

  // Carica pagina esistente
  useEffect(() => {
    if (!slug) return;

    /** Contenuto predefinito serializzato (se disponibile) */
    const defaultContent = hasDefaults ? serializeBlocks(getDefaultBlocks(slug)) : "";

    fetch(`/cms-api/pages/${slug}`)
      .then((r) => {
        if (r.status === 404) {
          // Pagina non ancora creata nel DB — inizializza con blocchi predefiniti
          setIsNewPage(true);
          setForm({
            title: sitePage?.title ?? slug,
            slug: slug,
            content: defaultContent,
            status: "publish",
          });
          setEditorReady(true);
          setLoading(false);
          return null;
        }
        if (!r.ok) throw new Error(`Errore ${r.status} ${r.statusText}`);
        return r.json();
      })
      .then((p) => {
        if (!p) return; // 404 case handled above
        const dbContent = p.content ?? "";
        // Se il contenuto dal DB è vuoto o non è block-content,
        // ma esistono blocchi predefiniti → precarica quelli
        const shouldUseDefaults =
          hasDefaults && (!dbContent.trim() || !isBlockContent(dbContent));
        setForm({
          title: p.title ?? "",
          slug: p.slug ?? "",
          content: shouldUseDefaults ? defaultContent : dbContent,
          status: p.status ?? "publish",
        });
        setEditorReady(true);
        setLoading(false);
      })
      .catch((err) => {
        // Anche in caso di errore (backend offline ecc.) carica i predefiniti
        // per permettere all'utente di lavorare offline
        if (hasDefaults) {
          setIsNewPage(true);
          setForm({
            title: sitePage?.title ?? slug,
            slug: slug,
            content: defaultContent,
            status: "publish",
          });
          setError(
            "Backend non raggiungibile — caricati i blocchi predefiniti. Salva quando il backend è disponibile.",
          );
          setEditorReady(true);
        } else {
          setError(err instanceof Error ? err.message : "Errore nel caricamento");
        }
        setLoading(false);
      });
  }, [slug, sitePage?.title, hasDefaults]);

  const update = useCallback(
    <K extends keyof PageForm>(key: K, value: PageForm[K]) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    [],
  );

  /** Ripristina i blocchi predefiniti (reset) */
  const resetToDefaults = useCallback(() => {
    if (!slug || !hasDefaults) return;
    if (!confirm("Vuoi ripristinare i blocchi predefiniti? Le modifiche attuali andranno perse.")) return;
    const serialized = serializeBlocks(getDefaultBlocks(slug));
    setForm((prev) => ({ ...prev, content: serialized }));
    setEditorKey((k) => k + 1); // forza il re-mount del builder
  }, [slug, hasDefaults]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const payload: PageInput = {
        title: form.title,
        slug: form.slug || undefined,
        content: form.content || undefined,
        status: form.status,
      };
      if (isNewPage) {
        await api.pages.create(payload);
        setIsNewPage(false);
      } else if (slug) {
        await api.pages.update(slug, payload);
      } else {
        await api.pages.create(payload);
      }
      setSuccess("Pagina salvata con successo!");
      setTimeout(() => setSuccess(null), 3000);
      if (!slug) {
        router.push(`/admin/pagine/${form.slug}/edit`);
        router.refresh();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nel salvataggio");
    } finally {
      setSaving(false);
    }
  };

  if (loading)
    return (
      <div className="text-center py-12 text-neutral-400">Caricamento…</div>
    );

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-neutral-400">
        <Link href="/admin/pagine" className="hover:text-[#4a90c4] transition-colors">
          Pagine
        </Link>
        <span>›</span>
        <span className="text-neutral-600 font-medium">{sitePage?.title ?? (form.title || "Nuova pagina")}</span>
      </div>

      {/* Messaggi */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm whitespace-pre-wrap flex items-start gap-2">
          <span className="shrink-0 mt-0.5">⚠️</span>
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg px-4 py-3 text-sm flex items-start gap-2">
          <span className="shrink-0 mt-0.5">✅</span>
          <span>{success}</span>
        </div>
      )}

      {/* Info pagina per pagine del sito */}
      {isSite && sitePage && (
        <div className="bg-blue-50/60 border border-blue-200/60 rounded-xl px-5 py-4 flex items-center gap-4">
          <span className="text-3xl">{sitePage.icon}</span>
          <div>
            <p className="text-sm font-semibold text-[#1a3a5c]">{sitePage.title}</p>
            <p className="text-xs text-neutral-500 mt-0.5">
              {sitePage.description} · Visibile su{" "}
              <a href={sitePage.route} target="_blank" rel="noopener noreferrer" className="text-[#4a90c4] underline">
                {sitePage.route}
              </a>
            </p>
          </div>
        </div>
      )}

      {/* Titolo e Slug — visibili per pagine custom */}
      {!isSite && (
        <div className="max-w-4xl space-y-4">
          <div>
            <label className="block text-sm font-semibold text-neutral-700 mb-1">
              Titolo *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => {
                update("title", e.target.value);
                // Auto-genera slug solo se nuovo (non ha ancora uno slug salvato)
                if (!slug && !form.slug) {
                  const auto = e.target.value
                    .toLowerCase()
                    .replace(/[àáâãäå]/g, "a").replace(/[èéêë]/g, "e")
                    .replace(/[ìíîï]/g, "i").replace(/[òóôõö]/g, "o")
                    .replace(/[ùúûü]/g, "u").replace(/ç/g, "c")
                    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
                  update("slug", auto);
                }
              }}
              className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
              placeholder="Titolo della pagina"
            />
          </div>
          {!slug && (
            <div>
              <label className="block text-sm font-semibold text-neutral-700 mb-1">
                Slug (URL) *
              </label>
              <div className="flex items-center gap-2">
                <span className="text-sm text-neutral-400">/</span>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    const val = e.target.value
                      .toLowerCase()
                      .replace(/[^a-z0-9-]/g, "");
                    update("slug", val);
                  }}
                  className="flex-1 rounded-lg border border-neutral-300 px-4 py-2.5 text-sm font-mono focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
                  placeholder="il-mio-slug"
                />
              </div>
              {form.slug && RESERVED_SLUGS.includes(form.slug) && (
                <p className="text-xs text-red-500 mt-1">
                  ⚠️ Questo slug è riservato. Scegli un nome diverso.
                </p>
              )}
              <p className="text-xs text-neutral-400 mt-1">
                La pagina sarà accessibile su <code className="bg-neutral-100 px-1 rounded">/{form.slug || "..."}</code>
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── Tab Modifica / Anteprima ── */}
      <div>
        <div className="flex items-center gap-3 mb-3 flex-wrap">
          <div className="flex bg-neutral-100 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setTab("edit")}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                tab === "edit"
                  ? "bg-white text-[#1a3a5c] shadow-sm"
                  : "text-neutral-500 hover:text-neutral-700"
              }`}
            >
              ✏️ Modifica
            </button>
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                tab === "preview"
                  ? "bg-white text-[#1a3a5c] shadow-sm"
                  : "text-neutral-500 hover:text-neutral-700"
              }`}
            >
              👁 Anteprima
            </button>
          </div>
          {isBlockContent(form.content) && (
            <span className="text-[10px] bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full font-medium">
              Page Builder
            </span>
          )}
          {isNewPage && (
            <span className="text-[10px] bg-amber-100 text-amber-700 px-2 py-0.5 rounded-full font-medium">
              Nuova — salva per pubblicare
            </span>
          )}
        </div>

        {/* ── Editor (Page Builder) ── */}
        {tab === "edit" && editorReady && (
          <PageBuilderEditor
            key={editorKey}
            content={form.content}
            onChange={(serialized) => update("content", serialized)}
            defaultBlocks={hasDefaults ? defaultBlocks : undefined}
            onResetDefaults={hasDefaults ? resetToDefaults : undefined}
          />
        )}

        {/* ── Live Preview ── */}
        {tab === "preview" && (
          <div className="border border-neutral-200 rounded-xl bg-white shadow-sm overflow-hidden">
            {/* Simulated browser chrome */}
            <div className="bg-neutral-50 border-b border-neutral-200 px-4 py-2 flex items-center gap-2">
              <div className="flex gap-1.5">
                <div className="w-3 h-3 rounded-full bg-red-400" />
                <div className="w-3 h-3 rounded-full bg-amber-400" />
                <div className="w-3 h-3 rounded-full bg-green-400" />
              </div>
              <div className="flex-1 bg-white rounded border border-neutral-200 px-3 py-1 text-xs text-neutral-500 font-mono">
                {typeof window === "undefined" ? "" : window.location.host}{sitePage?.route || `/${form.slug || "pagina"}`}
              </div>
              {slug && (
                <a
                  href={sitePage?.route || `/${slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-[#4a90c4] hover:text-[#1a3a5c] font-medium"
                >
                  Apri in nuova tab ↗
                </a>
              )}
            </div>
            {/* Contenuto anteprima */}
            {slug && !isNewPage ? (
              <iframe
                src={sitePage?.route || `/${slug}`}
                className="w-full border-0"
                style={{ height: "70vh", minHeight: "500px" }}
                title={`Anteprima: ${form.title}`}
              />
            ) : (
              <div className="p-6 sm:p-10 bg-white min-h-[400px]">
                <article className="max-w-4xl mx-auto">
                  <header className="mb-8 text-center">
                    <h1 className="text-3xl sm:text-4xl font-extrabold text-[#1a3a5c] uppercase tracking-wide">
                      {form.title || "Titolo pagina"}
                    </h1>
                    <div className="mt-4 h-[3px] w-20 bg-[#4a90c4] rounded-full mx-auto" />
                  </header>
                  {form.content ? (
                    <PageRenderer content={form.content} />
                  ) : (
                    <div className="text-center py-12 text-neutral-400">
                      <p className="text-lg">Nessun contenuto</p>
                      <p className="text-sm mt-1">Aggiungi blocchi nella tab Modifica, poi salva per visualizzare l&apos;anteprima</p>
                    </div>
                  )}
                </article>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="max-w-4xl flex items-center gap-3 pt-4 border-t border-neutral-200">
        <button
          type="submit"
          disabled={saving}
          className="bg-[#1a3a5c] text-white px-6 py-2.5 rounded-lg hover:bg-[#2a5a8c] transition-colors text-sm font-semibold disabled:opacity-50 shadow-sm"
        >
          {saving ? "Salvataggio…" : isNewPage ? "Pubblica pagina" : "Salva modifiche"}
        </button>
        <Link
          href="/admin/pagine"
          className="px-6 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition-colors"
        >
          ← Torna alle pagine
        </Link>
      </div>
    </form>
  );
}
