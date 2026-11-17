"use client";

/**
 * Admin dei Home Blocks (gallery homepage V15).
 *
 * Una pagina unica con:
 *  - lista blocchi con reorder ▲▼ e toggle enabled
 *  - creazione nuovo blocco (type + title)
 *  - espansione di un blocco per gestire i suoi items (upload/URL/quote),
 *    con reorder item e delete
 *
 * Scelta pragmatica: niente sottopagine separate — tutto nella lista, così
 * l'utente ha feedback immediato e non deve navigare avanti/indietro.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  api,
  type HomeBlockDto,
  type HomeBlockInput,
  type HomeBlockItemDto,
  type HomeBlockItemInput,
  type HomeBlockType,
} from "@/lib/api";

const TYPE_META: Record<HomeBlockType, { label: string; icon: string; hint: string }> = {
  IMAGE_GALLERY: { label: "Immagini", icon: "🖼️", hint: "Upload foto o URL esterno" },
  VIDEO_GALLERY: { label: "Video", icon: "🎥", hint: "URL YouTube/Vimeo o file caricato" },
  AUDIO_GALLERY: { label: "Audio", icon: "🎧", hint: "Spotify embed, MP3, stream podcast" },
  QUOTE_GALLERY: { label: "Citazioni", icon: "💬", hint: "Testo + autore + fonte" },
};

export default function HomeBlocksAdminPage() {
  const [blocks, setBlocks] = useState<HomeBlockDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.homeBlocks.adminList();
      setBlocks([...list].sort((a, b) => a.position - b.position));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore caricamento");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const moveBlock = async (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= blocks.length) return;
    const previous = blocks;
    const next = [...blocks];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    setBlocks(next); // optimistic
    try {
      // Il backend è strict-transazionale: usa la risposta autoritativa.
      const reordered = await api.homeBlocks.reorder(next.map((b) => b.id));
      setBlocks([...reordered].sort((a, b) => a.position - b.position));
    } catch (e) {
      setBlocks(previous); // rollback
      alert(e instanceof Error ? e.message : "Errore riordino");
    }
  };

  const toggleEnabled = async (block: HomeBlockDto) => {
    try {
      const updated = await api.homeBlocks.update(block.id, {
        type: block.type,
        title: block.title,
        subtitle: block.subtitle,
        enabled: !block.enabled,
        configJson: block.configJson,
      });
      setBlocks((prev) => prev.map((b) => (b.id === updated.id ? { ...b, ...updated, items: b.items } : b)));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    }
  };

  const deleteBlock = async (block: HomeBlockDto) => {
    if (!confirm(`Eliminare il blocco "${block.title || `#${block.id}`}"?`)) return;
    try {
      await api.homeBlocks.delete(block.id);
      setBlocks((prev) => prev.filter((b) => b.id !== block.id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    }
  };

  return (
    <div className="max-w-5xl mx-auto">
      <header className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#1a3a5c]">Home Blocks</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Gallery configurabili della homepage (V15). Si possono riutilizzare in qualsiasi pagina tramite il blocco &quot;Home Block (riferimento)&quot; del page builder.
          </p>
        </div>
        <Link
          href="/admin/pagine"
          className="text-xs text-[#4a90c4] hover:underline shrink-0"
        >
          ← Torna alle pagine
        </Link>
      </header>

      <CreateBlockForm onCreated={(b) => setBlocks((prev) => [...prev, b])} />

      {loading && <p className="text-sm text-neutral-400 mt-6">Caricamento…</p>}
      {error && <p className="text-sm text-red-500 mt-6">{error}</p>}

      {!loading && blocks.length === 0 && (
        <div className="mt-6 p-8 text-center bg-neutral-50 border border-dashed border-neutral-200 rounded-xl text-neutral-500 text-sm">
          Nessun blocco configurato. Crea il primo qui sopra.
        </div>
      )}

      <div className="mt-6 space-y-3">
        {blocks.map((block, idx) => (
          <BlockRow
            key={block.id}
            block={block}
            idx={idx}
            total={blocks.length}
            expanded={expandedId === block.id}
            onToggleExpand={() => setExpandedId(expandedId === block.id ? null : block.id)}
            onMove={(dir) => moveBlock(idx, dir)}
            onToggleEnabled={() => toggleEnabled(block)}
            onDelete={() => deleteBlock(block)}
            onUpdate={(updated) =>
              setBlocks((prev) => prev.map((b) => (b.id === updated.id ? updated : b)))
            }
          />
        ))}
      </div>
    </div>
  );
}

/* ── Creazione nuovo blocco ────────────────────────────── */

function CreateBlockForm({ onCreated }: { onCreated: (b: HomeBlockDto) => void }) {
  const [type, setType] = useState<HomeBlockType>("IMAGE_GALLERY");
  const [title, setTitle] = useState("");
  const [creating, setCreating] = useState(false);

  const submit = async () => {
    setCreating(true);
    try {
      // Il backend dichiara `configJson: string` (non object): la
      // serializzazione avviene trasparentemente in api.homeBlocks.create.
      const created = await api.homeBlocks.create({
        type,
        title: title.trim() || undefined,
        enabled: true,
        configJson: { layout: "grid" },
      });
      onCreated(created);
      setTitle("");
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="p-4 rounded-xl bg-white border border-neutral-200 shadow-sm">
      <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block mb-2">
        Nuovo blocco
      </span>
      <div className="flex flex-col sm:flex-row gap-2">
        <select
          value={type}
          onChange={(e) => setType(e.target.value as HomeBlockType)}
          className="rounded border border-neutral-200 px-2.5 py-1.5 text-sm sm:w-56"
        >
          {(Object.keys(TYPE_META) as HomeBlockType[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_META[t].icon} {TYPE_META[t].label}
            </option>
          ))}
        </select>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Titolo (opzionale)"
          className="flex-1 rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        />
        <button
          type="button"
          onClick={submit}
          disabled={creating}
          className="px-4 py-1.5 rounded bg-[#1a3a5c] text-white text-sm font-medium hover:bg-[#4a90c4] disabled:opacity-50"
        >
          {creating ? "Creazione…" : "+ Crea"}
        </button>
      </div>
      <p className="text-[10px] text-neutral-400 mt-2">{TYPE_META[type].hint}</p>
    </div>
  );
}

/* ── Riga blocco ───────────────────────────────────────── */

function BlockRow({
  block,
  idx,
  total,
  expanded,
  onToggleExpand,
  onMove,
  onToggleEnabled,
  onDelete,
  onUpdate,
}: {
  block: HomeBlockDto;
  idx: number;
  total: number;
  expanded: boolean;
  onToggleExpand: () => void;
  onMove: (dir: "up" | "down") => void;
  onToggleEnabled: () => void;
  onDelete: () => void;
  onUpdate: (b: HomeBlockDto) => void;
}) {
  const meta = TYPE_META[block.type];
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(block.title ?? "");
  const [subtitle, setSubtitle] = useState(block.subtitle ?? "");
  const [layout, setLayout] = useState<string>(block.configJson?.layout ?? "grid");
  const [columns, setColumns] = useState<number>(block.configJson?.columns ?? 3);

  const saveMeta = async () => {
    try {
      const updated = await api.homeBlocks.update(block.id, {
        type: block.type,
        title: title.trim() || null,
        subtitle: subtitle.trim() || null,
        enabled: block.enabled,
        configJson: {
          ...(block.configJson ?? {}),
          layout: layout as "grid" | "carousel" | "strip",
          columns: columns as 2 | 3 | 4,
        },
      });
      onUpdate({ ...updated, items: block.items });
      setEditing(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    }
  };

  return (
    <div className={`rounded-xl border ${block.enabled ? "border-neutral-200 bg-white" : "border-amber-200 bg-amber-50/30"} overflow-hidden`}>
      <div className="flex items-center gap-3 p-3">
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => onMove("up")}
            disabled={idx === 0}
            className="p-0.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 text-xs"
          >▲</button>
          <button
            type="button"
            onClick={() => onMove("down")}
            disabled={idx === total - 1}
            className="p-0.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 text-xs"
          >▼</button>
        </div>
        <span className="text-2xl">{meta.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
              {meta.label}
            </span>
            {!block.enabled && (
              <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 rounded">Disabilitato</span>
            )}
          </div>
          <div className="text-sm font-semibold text-[#1a3a5c] truncate">
            {block.title || <span className="italic text-neutral-400">Senza titolo</span>}
          </div>
          <div className="text-[11px] text-neutral-500">
            {block.items.length} item · posizione {block.position}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onToggleEnabled}
            className={`text-xs px-2 py-1 rounded ${block.enabled ? "bg-neutral-100 text-neutral-600" : "bg-green-100 text-green-700"}`}
            title={block.enabled ? "Disabilita" : "Abilita"}
          >
            {block.enabled ? "👁 On" : "🚫 Off"}
          </button>
          <button
            type="button"
            onClick={() => setEditing(!editing)}
            className="text-xs px-2 py-1 rounded bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
          >
            ✏️
          </button>
          <button
            type="button"
            onClick={onToggleExpand}
            className="text-xs px-2 py-1 rounded bg-[#1a3a5c] text-white hover:bg-[#4a90c4]"
          >
            {expanded ? "Chiudi" : `${block.items.length} item`}
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="text-xs px-2 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100"
          >
            🗑
          </button>
        </div>
      </div>

      {editing && (
        <div className="px-3 pb-3 border-t border-neutral-100 pt-3 bg-neutral-50 space-y-2">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Titolo"
            className="w-full rounded border border-neutral-200 px-2 py-1 text-sm"
          />
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Sottotitolo / occhiello"
            className="w-full rounded border border-neutral-200 px-2 py-1 text-sm"
          />
          <div className="flex gap-2">
            <select
              value={layout}
              onChange={(e) => setLayout(e.target.value)}
              className="rounded border border-neutral-200 px-2 py-1 text-sm flex-1"
            >
              <option value="grid">🔲 Grid</option>
              <option value="carousel">🎠 Carosello</option>
              {block.type !== "QUOTE_GALLERY" && <option value="strip">📏 Strip</option>}
              {block.type === "AUDIO_GALLERY" && <option value="list">📋 Lista</option>}
              {block.type === "QUOTE_GALLERY" && <option value="single">📌 Singola</option>}
            </select>
            {layout === "grid" && (
              <select
                value={columns}
                onChange={(e) => setColumns(Number(e.target.value))}
                className="rounded border border-neutral-200 px-2 py-1 text-sm w-28"
              >
                <option value={2}>2 col</option>
                <option value={3}>3 col</option>
                <option value={4}>4 col</option>
              </select>
            )}
          </div>
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="text-xs px-3 py-1.5 rounded bg-neutral-100 text-neutral-600"
            >Annulla</button>
            <button
              type="button"
              onClick={saveMeta}
              className="text-xs px-3 py-1.5 rounded bg-[#1a3a5c] text-white font-medium"
            >Salva</button>
          </div>
        </div>
      )}

      {expanded && (
        <ItemsManager
          block={block}
          onChange={(items) => onUpdate({ ...block, items })}
        />
      )}
    </div>
  );
}

/* ── Gestione item di un blocco ─────────────────────────── */

function ItemsManager({
  block,
  onChange,
}: {
  block: HomeBlockDto;
  onChange: (items: HomeBlockItemDto[]) => void;
}) {
  const items = block.items;

  const addItem = async (input: HomeBlockItemInput) => {
    try {
      const updated = await api.homeBlocks.items.create(block.id, input);
      onChange(updated.items);
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    }
  };

  const deleteItem = async (id: number) => {
    if (!confirm("Eliminare questo item?")) return;
    try {
      await api.homeBlocks.items.delete(id);
      onChange(items.filter((i) => i.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "Errore");
    }
  };

  const moveItem = async (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= items.length) return;
    const previous = items;
    const next = [...items];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    onChange(next); // optimistic
    try {
      const updated = await api.homeBlocks.items.reorder(block.id, next.map((i) => i.id));
      // Il backend è strict-transazionale: in caso di rollback torna 400 e
      // arriviamo nel catch. In caso di successo usiamo gli items autoritativi
      // del blocco restituito.
      onChange(updated.items);
    } catch (e) {
      // Rollback locale dell'ordinamento ottimistico
      onChange(previous);
      alert(e instanceof Error ? e.message : "Errore riordino");
    }
  };

  return (
    <div className="border-t border-neutral-200 bg-neutral-50/50 p-3 space-y-2">
      <span className="text-[11px] font-bold text-neutral-500 uppercase tracking-wider block">
        Items ({items.length})
      </span>

      {items.map((item, idx) => (
        <ItemRow
          key={item.id}
          item={item}
          blockType={block.type}
          onMove={(dir) => moveItem(idx, dir)}
          onDelete={() => deleteItem(item.id)}
          canMoveUp={idx > 0}
          canMoveDown={idx < items.length - 1}
        />
      ))}

      <AddItemForm blockType={block.type} onAdd={addItem} />
    </div>
  );
}

function ItemRow({
  item,
  blockType,
  onMove,
  onDelete,
  canMoveUp,
  canMoveDown,
}: {
  item: HomeBlockItemDto;
  blockType: HomeBlockType;
  onMove: (dir: "up" | "down") => void;
  onDelete: () => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const mediaUrl = item.media
    ? item.media.url?.startsWith("http")
      ? item.media.url
      : `/cms-api/media/${item.media.id}`
    : item.externalUrl;

  return (
    <div className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white p-2">
      <div className="flex flex-col gap-0.5">
        <button
          type="button"
          onClick={() => onMove("up")}
          disabled={!canMoveUp}
          className="p-0.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 text-[10px]"
        >▲</button>
        <button
          type="button"
          onClick={() => onMove("down")}
          disabled={!canMoveDown}
          className="p-0.5 text-neutral-400 hover:text-neutral-700 disabled:opacity-30 text-[10px]"
        >▼</button>
      </div>

      {blockType === "IMAGE_GALLERY" && mediaUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={mediaUrl} alt="" className="w-12 h-12 rounded object-cover border border-neutral-200" />
      )}

      <div className="flex-1 min-w-0 text-xs">
        {blockType === "QUOTE_GALLERY" ? (
          <>
            <div className="italic text-neutral-700 line-clamp-2">&ldquo;{item.quoteText}&rdquo;</div>
            {item.quoteAuthor && (
              <div className="text-neutral-500 mt-0.5">— {item.quoteAuthor}{item.quoteSource ? `, ${item.quoteSource}` : ""}</div>
            )}
          </>
        ) : (
          <>
            <div className="font-mono text-[11px] text-neutral-700 truncate" title={mediaUrl ?? ""}>
              {item.media ? `📎 ${item.media.filename}` : mediaUrl || "—"}
            </div>
            {item.caption && <div className="text-neutral-500 truncate">{item.caption}</div>}
          </>
        )}
      </div>

      <button
        type="button"
        onClick={onDelete}
        className="text-red-500 hover:text-red-700 text-sm px-1"
      >✕</button>
    </div>
  );
}

function AddItemForm({
  blockType,
  onAdd,
}: {
  blockType: HomeBlockType;
  onAdd: (input: HomeBlockItemInput) => Promise<void>;
}) {
  const [url, setUrl] = useState("");
  const [caption, setCaption] = useState("");
  const [quoteText, setQuoteText] = useState("");
  const [quoteAuthor, setQuoteAuthor] = useState("");
  const [quoteSource, setQuoteSource] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const resetForm = () => {
    setUrl(""); setCaption(""); setQuoteText(""); setQuoteAuthor(""); setQuoteSource("");
  };

  const submitUrl = async () => {
    if (!url.trim()) return;
    setBusy(true);
    try {
      await onAdd({ externalUrl: url.trim(), caption: caption.trim() || null });
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  const submitQuote = async () => {
    if (!quoteText.trim()) return;
    setBusy(true);
    try {
      await onAdd({
        quoteText: quoteText.trim(),
        quoteAuthor: quoteAuthor.trim() || null,
        quoteSource: quoteSource.trim() || null,
      });
      resetForm();
    } finally {
      setBusy(false);
    }
  };

  /** Upload multiplo con eventuale filtro MIME (accept). */
  const uploadFiles = async (fileList: FileList | File[]) => {
    const all = Array.from(fileList);
    if (all.length === 0) return;
    const mimePrefix =
      blockType === "IMAGE_GALLERY" ? "image/"
      : blockType === "VIDEO_GALLERY" ? "video/"
      : blockType === "AUDIO_GALLERY" ? "audio/"
      : null;
    const files = mimePrefix ? all.filter((f) => f.type.startsWith(mimePrefix)) : all;
    if (files.length === 0) {
      alert(`Nessun file compatibile (${mimePrefix ?? "*"}) nei file selezionati.`);
      return;
    }
    setProgress({ done: 0, total: files.length });
    const sharedCaption = caption.trim() || null;
    try {
      for (let i = 0; i < files.length; i++) {
        const f = files[i];
        const media = await api.media.upload(f);
        await onAdd({ mediaId: media.id, caption: sharedCaption });
        setProgress({ done: i + 1, total: files.length });
      }
      resetForm();
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore upload");
    } finally {
      setProgress(null);
    }
  };

  const handleUploadInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    await uploadFiles(files);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) void uploadFiles(files);
  };

  if (blockType === "QUOTE_GALLERY") {
    return (
      <div className="rounded-lg border border-dashed border-neutral-300 bg-white p-2.5 space-y-1.5">
        <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">+ Aggiungi citazione</span>
        <textarea
          value={quoteText}
          onChange={(e) => setQuoteText(e.target.value)}
          rows={2}
          placeholder="Testo della citazione"
          className="w-full rounded border border-neutral-200 px-2 py-1 text-xs resize-y"
        />
        <input type="text" value={quoteAuthor} onChange={(e) => setQuoteAuthor(e.target.value)} placeholder="Autore" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
        <input type="text" value={quoteSource} onChange={(e) => setQuoteSource(e.target.value)} placeholder="Fonte / opera (opzionale)" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
        <button
          type="button"
          onClick={submitQuote}
          disabled={busy || !quoteText.trim()}
          className="w-full py-1.5 rounded bg-[#1a3a5c] text-white text-xs font-medium disabled:opacity-50"
        >{busy ? "…" : "Aggiungi citazione"}</button>
      </div>
    );
  }

  const accept =
    blockType === "IMAGE_GALLERY"
      ? "image/*"
      : blockType === "VIDEO_GALLERY"
        ? "video/*"
        : "audio/*";
  const urlPlaceholder =
    blockType === "IMAGE_GALLERY"
      ? "URL immagine esterna"
      : blockType === "VIDEO_GALLERY"
        ? "https://youtube.com/watch?v=… o URL video"
        : "https://open.spotify.com/… o URL .mp3";
  const dropLabel =
    blockType === "IMAGE_GALLERY"
      ? "Trascina qui immagini (anche più file)"
      : blockType === "VIDEO_GALLERY"
        ? "Trascina qui video (anche più file)"
        : "Trascina qui file audio (anche più file)";

  const uploading = progress !== null;

  return (
    <div
      className={`rounded-lg border border-dashed bg-white p-2.5 space-y-1.5 transition-colors ${
        dragOver ? "border-[#4a90c4] bg-[#4a90c4]/5 ring-2 ring-[#4a90c4]/40" : "border-neutral-300"
      }`}
      onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setDragOver(true); }}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragOver(true); }}
      onDragLeave={(e) => {
        e.preventDefault(); e.stopPropagation();
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setDragOver(false);
      }}
      onDrop={handleDrop}
    >
      <span className="text-[10px] font-bold text-neutral-500 uppercase tracking-wider block">+ Aggiungi item</span>
      <input
        type="text"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        placeholder="Didascalia (applicata a tutti i file caricati in batch)"
        className="w-full rounded border border-neutral-200 px-2 py-1 text-xs"
      />
      <div className="flex gap-1.5">
        <label className="px-2.5 py-1 rounded border border-dashed border-neutral-300 text-xs text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] cursor-pointer whitespace-nowrap">
          {uploading ? `Caricamento ${progress!.done}/${progress!.total}…` : "📤 Upload (multipli)"}
          <input type="file" className="hidden" accept={accept} multiple onChange={handleUploadInput} disabled={uploading} />
        </label>
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={urlPlaceholder}
          className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs"
        />
        <button
          type="button"
          onClick={submitUrl}
          disabled={busy || !url.trim()}
          className="px-2.5 py-1 rounded bg-[#1a3a5c] text-white text-xs font-medium disabled:opacity-50"
        >{busy ? "…" : "+"}</button>
      </div>
      <div className={`text-center text-[10px] py-1 ${dragOver ? "text-[#4a90c4] font-semibold" : "text-neutral-400"}`}>
        {dragOver ? "✨ Rilascia per caricare tutto" : `💡 ${dropLabel}`}
      </div>
    </div>
  );
}

