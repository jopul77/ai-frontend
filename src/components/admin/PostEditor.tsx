"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { TipTapEditor } from "@/components/admin/TipTapEditor";
import { api, type PostInput, type CategoryDto, type TagDto } from "@/lib/api";
import { makeImagesResponsive } from "@/lib/sanitize-html";

interface PostForm {
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  status: string;
  categoryIds: number[];
  tagIds: number[];
  featuredMediaId: string;
}

const EMPTY: PostForm = {
  title: "", slug: "", content: "", excerpt: "", status: "publish",
  categoryIds: [], tagIds: [], featuredMediaId: "",
};

export function PostEditor({ slug }: { slug?: string }) {
  const router = useRouter();
  const [form, setForm] = useState<PostForm>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loading, setLoading] = useState(!!slug);
  const [error, setError] = useState<string | null>(null);

  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [tags, setTags] = useState<TagDto[]>([]);
  const [catsLoading, setCatsLoading] = useState(true);
  const [tagsLoading, setTagsLoading] = useState(true);

  // Featured media upload
  const [featuredPreview, setFeaturedPreview] = useState<string | null>(null);
  const [uploadingFeatured, setUploadingFeatured] = useState(false);
  const featuredInputRef = useRef<HTMLInputElement>(null);

  // Tag autocomplete
  const [tagQuery, setTagQuery] = useState("");
  const [tagOpen, setTagOpen] = useState(false);
  const tagRef = useRef<HTMLDivElement>(null);
  const [contentTab, setContentTab] = useState<"edit" | "preview">("edit");

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (tagRef.current && !tagRef.current.contains(e.target as Node)) setTagOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const filteredTags = tags.filter(
    (t) => !form.tagIds.includes(t.id) && t.name.toLowerCase().includes(tagQuery.toLowerCase()),
  );

  // Load reference data
  useEffect(() => {
    fetch("/cms-api/categories").then(r => r.json()).then(setCategories).catch(() => {}).finally(() => setCatsLoading(false));
    fetch("/cms-api/tags").then(r => r.json()).then(setTags).catch(() => {}).finally(() => setTagsLoading(false));
  }, []);

  useEffect(() => {
    if (!slug) return;
    fetch(`/cms-api/posts/${slug}`)
      .then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
      .then((p) => {
        setForm({
          title: p.title ?? "", slug: p.slug ?? "",
          content: p.content ?? "", excerpt: p.excerpt ?? "",
          status: p.status ?? "publish",
          categoryIds: (p.categories ?? []).map((c: CategoryDto) => c.id),
          tagIds: (p.tags ?? []).map((t: TagDto) => t.id),
          featuredMediaId: p.featuredMedia?.id ? String(p.featuredMedia.id) : "",
        });
        if (p.featuredMedia) {
          const url = p.featuredMedia.url?.startsWith("http") ? p.featuredMedia.url : `/cms-api/media/${p.featuredMedia.id}`;
          setFeaturedPreview(url);
        }
      })
      .catch(() => setError("Errore nel caricamento del post"))
      .finally(() => setLoading(false));
  }, [slug]);

  const update = useCallback(
    <K extends keyof PostForm>(key: K, value: PostForm[K]) =>
      setForm((prev) => ({ ...prev, [key]: value })),
    [],
  );

  const toggleCategory = useCallback((id: number) => {
    setForm((prev) => ({
      ...prev,
      categoryIds: prev.categoryIds.includes(id) ? prev.categoryIds.filter(c => c !== id) : [...prev.categoryIds, id],
    }));
  }, []);

  const removeTag = useCallback((id: number) => {
    setForm((prev) => ({ ...prev, tagIds: prev.tagIds.filter(t => t !== id) }));
  }, []);

  const selectTag = useCallback((id: number) => {
    setForm((prev) => ({ ...prev, tagIds: [...prev.tagIds, id] }));
    setTagQuery("");
    setTagOpen(false);
  }, []);

  const handleFeaturedUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFeatured(true);
    try {
      const media = await api.media.upload(file);
      setForm((prev) => ({ ...prev, featuredMediaId: String(media.id) }));
      const url = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
      setFeaturedPreview(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore upload immagine");
    } finally {
      setUploadingFeatured(false);
      if (featuredInputRef.current) featuredInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: PostInput = {
        title: form.title,
        slug: form.slug || undefined,
        content: form.content || undefined,
        excerpt: form.excerpt || undefined,
        status: form.status,
        categoryIds: form.categoryIds.length > 0 ? form.categoryIds : undefined,
        tagIds: form.tagIds.length > 0 ? form.tagIds : undefined,
        featuredMediaId: form.featuredMediaId ? Number(form.featuredMediaId) : undefined,
      };
      if (slug) {
        await api.posts.update(slug, payload);
      } else {
        await api.posts.create(payload);
      }
      router.push("/admin/posts");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nel salvataggio");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!slug) return;
    if (!confirm("Sei sicuro di voler eliminare questo post?")) return;
    setDeleting(true);
    setError(null);
    try {
      await api.posts.delete(slug);
      router.push("/admin/posts");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nell'eliminazione");
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <div className="text-center py-12 text-neutral-400">Caricamento…</div>;

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm whitespace-pre-wrap">{error}</div>
      )}

      {/* Titolo */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Titolo *</label>
        <input type="text" required value={form.title} onChange={(e) => update("title", e.target.value)}
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          placeholder="Titolo del post" />
      </div>

      {/* Slug + Stato */}
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Slug</label>
          <input type="text" value={form.slug} onChange={(e) => update("slug", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder="Generato automaticamente se vuoto" />
        </div>
        <div>
          <label className="block text-sm font-semibold text-neutral-700 mb-1">Stato</label>
          <select value={form.status} onChange={(e) => update("status", e.target.value)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none">
            <option value="publish">Pubblicato</option>
            <option value="draft">Bozza</option>
          </select>
        </div>
      </div>

      {/* Estratto */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Estratto</label>
        <textarea value={form.excerpt} onChange={(e) => update("excerpt", e.target.value)} rows={2}
          className="w-full rounded-lg border border-neutral-300 px-4 py-2.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none resize-y"
          placeholder="Breve descrizione per anteprime" />
      </div>

      {/* Immagine in evidenza */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Immagine in evidenza</label>
        <div className="flex items-start gap-4">
          {featuredPreview && (
            <div className="relative w-32 h-20 rounded-lg overflow-hidden border border-neutral-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={featuredPreview} alt="Anteprima" className="w-full h-full object-cover" />
              <button type="button" onClick={() => { setFeaturedPreview(null); update("featuredMediaId", ""); }}
                className="absolute top-0.5 right-0.5 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-red-600">×</button>
            </div>
          )}
          <button type="button" onClick={() => featuredInputRef.current?.click()} disabled={uploadingFeatured}
            className="px-4 py-2 rounded-lg border border-dashed border-neutral-300 text-sm text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors disabled:opacity-50">
            {uploadingFeatured ? "Caricamento…" : featuredPreview ? "Cambia immagine" : "Carica immagine"}
          </button>
          <input ref={featuredInputRef} type="file" className="hidden" accept="image/*" onChange={handleFeaturedUpload} />
        </div>
      </div>

      {/* Categorie */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-2">Categorie</label>
        {catsLoading ? (
          <p className="text-xs text-neutral-400">Caricamento…</p>
        ) : categories.length === 0 ? (
          <p className="text-xs text-amber-600">Nessuna categoria trovata</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const selected = form.categoryIds.includes(cat.id);
              return (
                <button key={cat.id} type="button" onClick={() => toggleCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    selected ? "bg-orange-100 border-orange-400 text-orange-800" : "bg-neutral-50 border-neutral-200 text-neutral-600 hover:bg-neutral-100"
                  }`}>
                  {cat.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Tags autocomplete */}
      <div>
        <label className="block text-sm font-semibold text-neutral-700 mb-1">Tag</label>
        {form.tagIds.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {form.tagIds.map((id) => {
              const tag = tags.find((t) => t.id === id);
              if (!tag) return null;
              return (
                <span key={id} className="inline-flex items-center gap-1 bg-indigo-50 border border-indigo-200 text-indigo-800 text-xs font-medium pl-2.5 pr-1 py-1 rounded-full">
                  {tag.name}
                  <button type="button" onClick={() => removeTag(id)}
                    className="hover:bg-indigo-200 rounded-full w-4 h-4 flex items-center justify-center text-indigo-500 hover:text-indigo-700 transition-colors">×</button>
                </span>
              );
            })}
          </div>
        )}
        <div ref={tagRef} className="relative">
          <input type="text" value={tagQuery}
            onChange={(e) => { setTagQuery(e.target.value); setTagOpen(true); }}
            onFocus={() => setTagOpen(true)}
            className="w-full rounded-lg border border-neutral-300 px-4 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            placeholder={tagsLoading ? "Caricamento tag…" : "Cerca tag…"}
            disabled={tagsLoading} />
          {tagOpen && tagQuery.trim().length > 0 && (
            <div className="absolute z-20 left-0 right-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-lg max-h-48 overflow-y-auto">
              {filteredTags.length === 0 && (
                <div className="px-4 py-2.5 text-xs text-neutral-400">Nessun tag trovato</div>
              )}
              {filteredTags.map((t) => (
                <button key={t.id} type="button" onClick={() => selectTag(t.id)}
                  className="w-full text-left px-4 py-2 text-sm hover:bg-neutral-50 transition-colors">
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Contenuto */}
      <div>
        <div className="flex items-center gap-2 mb-1">
          <label className="text-sm font-semibold text-neutral-700">Contenuto</label>
          <div className="flex bg-neutral-100 rounded-lg p-0.5 ml-auto">
            <button type="button" onClick={() => setContentTab("edit")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                contentTab === "edit" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>
              ✏️ Editor
            </button>
            <button type="button" onClick={() => setContentTab("preview")}
              className={`px-3 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                contentTab === "preview" ? "bg-white text-[#1a3a5c] shadow-sm" : "text-neutral-500 hover:text-neutral-700"
              }`}>
              👁 Anteprima
            </button>
          </div>
        </div>
        {contentTab === "edit" ? (
          <TipTapEditor content={form.content} onChange={(html) => update("content", html)} placeholder="Scrivi il contenuto del post…" />
        ) : (
          <div className="border border-neutral-200 rounded-lg bg-white p-6 min-h-[300px]">
            {form.content ? (
              <div
                className="prose prose-neutral max-w-none prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4]"
                dangerouslySetInnerHTML={{ __html: makeImagesResponsive(form.content) }}
              />
            ) : (
              <p className="text-neutral-400 text-center py-8">Nessun contenuto da visualizzare</p>
            )}
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-4 border-t border-neutral-200">
        <button type="submit" disabled={saving}
          className="bg-orange-600 text-white px-6 py-2.5 rounded-lg hover:bg-orange-700 transition-colors text-sm font-semibold disabled:opacity-50">
          {saving ? "Salvataggio…" : slug ? "Aggiorna post" : "Crea post"}
        </button>
        <button type="button" onClick={() => router.push("/admin/posts")}
          className="px-6 py-2.5 rounded-lg border border-neutral-300 text-sm font-medium text-neutral-600 hover:bg-neutral-50 transition-colors">
          Annulla
        </button>
        {slug && (
          <button type="button" onClick={handleDelete} disabled={deleting}
            className="ml-auto bg-red-50 text-red-600 px-5 py-2.5 rounded-lg hover:bg-red-100 border border-red-200 transition-colors text-sm font-medium disabled:opacity-50">
            {deleting ? "Eliminazione…" : "Elimina"}
          </button>
        )}
      </div>
    </form>
  );
}
