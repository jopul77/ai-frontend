"use client";

/**
 * Gestisce gli allegati media V13 di un evento: video (URL esterno o upload),
 * gallerie di foto, foto singole, PDF, slide, note.
 *
 * Appare sotto la sezione Volantino nell'editor evento. Richiede che l'evento
 * sia gia' stato creato (serve lo slug per gli endpoint REST).
 *
 * UI:
 *   - lista ordinata per position, con anteprima + badge tipo
 *   - "+ Aggiungi" con selettore tipo (VIDEO_URL / upload altri)
 *   - per ogni item: title/caption editabili inline, riordino ↑/↓, elimina
 *
 * Il drag&drop nativo sarebbe piu' bello ma le frecce sono sufficienti per
 * una prima iterazione e funzionano bene anche da mobile.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import {
  api,
  type EventoMediaItemDto,
  type EventoMediaType,
} from "@/lib/api";
import { EventoPressAiModal } from "./EventoPressAiModal";

const TYPE_LABEL: Record<EventoMediaType, { label: string; icon: string; hint: string; accept: string }> = {
  VIDEO_URL:  { label: "Video (YouTube/URL)", icon: "🎬", hint: "Incolla l'URL di YouTube, Vimeo o altro stream",       accept: "" },
  VIDEO_FILE: { label: "Video (file)",        icon: "🎥", hint: "Carica un file video (MP4, MOV…)",                     accept: "video/*" },
  PHOTO:      { label: "Foto singola",        icon: "📷", hint: "Una fotografia",                                       accept: "image/*" },
  GALLERY:    { label: "Galleria (foto)",     icon: "🖼",  hint: "Foto parte di una galleria (puoi aggiungerne piu' di una)", accept: "image/*" },
  PDF:        { label: "PDF / Appunti",       icon: "📄", hint: "Dispense, appunti, documento PDF",                    accept: "application/pdf,.pdf" },
  SLIDE:      { label: "Diapositive",         icon: "📊", hint: "Presentazione (PDF o immagini)",                       accept: "application/pdf,image/*,.pdf,.ppt,.pptx" },
  NOTE:       { label: "Nota testuale",       icon: "📝", hint: "Un file di testo o un appunto",                        accept: ".txt,.md,text/plain" },
  PRESS_URL:  { label: "Rassegna stampa (link)", icon: "📰", hint: "Link a un articolo pubblicato online (giornale, testata, blog)", accept: "" },
  PRESS_FILE: { label: "Rassegna stampa (PDF)",  icon: "🗞",  hint: "PDF o scansione di un ritaglio di giornale",                    accept: "application/pdf,image/*,.pdf" },
};

// Estrae l'id YouTube per renderizzare un'anteprima thumbnail rapida.
function youtubeIdOf(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.slice(1).split(/[?&#]/)[0] || null;
    if (u.hostname.includes("youtube.com")) {
      const v = u.searchParams.get("v");
      if (v) return v;
      const m = u.pathname.match(/\/(embed|shorts)\/([A-Za-z0-9_-]+)/);
      if (m) return m[2];
    }
  } catch { /* malformed url — fine */ }
  return null;
}

function previewFor(item: EventoMediaItemDto): { kind: "img" | "icon"; src?: string; icon: string } {
  if (item.mediaType === "VIDEO_URL" && item.externalUrl) {
    const yt = youtubeIdOf(item.externalUrl);
    if (yt) return { kind: "img", src: `https://img.youtube.com/vi/${yt}/mqdefault.jpg`, icon: "🎬" };
    return { kind: "icon", icon: "🎬" };
  }
  if (item.media) {
    if (item.media.mimeType?.startsWith("image/")) {
      const url = item.media.url?.startsWith("http") ? item.media.url : `/cms-api/media/${item.media.id}`;
      return { kind: "img", src: url, icon: TYPE_LABEL[item.mediaType].icon };
    }
  }
  return { kind: "icon", icon: TYPE_LABEL[item.mediaType].icon };
}

export function EventoMediaManager({ slug }: { slug: string }) {
  const [items, setItems] = useState<EventoMediaItemDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Form "aggiungi allegato"
  const [addType, setAddType] = useState<EventoMediaType>("VIDEO_URL");
  const [addUrl, setAddUrl] = useState("");
  const [addTitle, setAddTitle] = useState("");
  const [uploading, setUploading] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  // Editing inline di un item
  const [editId, setEditId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editCaption, setEditCaption] = useState("");
  // Modale "rassegna stampa AI"
  const [showPressAi, setShowPressAi] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api.eventi.media
      .list(slug)
      .then(setItems)
      .catch((err) => setError(err instanceof Error ? err.message : String(err)))
      .finally(() => setLoading(false));
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  const handleAttachUrl = async () => {
    if (!addUrl.trim()) { setError("URL mancante"); return; }
    setUploading(true);
    setError(null);
    try {
      await api.eventi.media.attach(slug, {
        mediaType: addType,
        externalUrl: addUrl.trim(),
        title: addTitle.trim() || undefined,
      });
      setAddUrl("");
      setAddTitle("");
      setLastAdded(`${TYPE_LABEL[addType].icon} ${TYPE_LABEL[addType].label} aggiunto${addTitle.trim() ? `: ${addTitle.trim()}` : ""}`);
      setTimeout(() => setLastAdded(null), 4000);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nell'aggiunta");
    } finally {
      setUploading(false);
    }
  };

  const handleAttachFile = async (file: File) => {
    await handleAttachFiles([file]);
  };

  /**
   * BUG-FIX gallery-multi-upload:
   *   Pre-fix l'editor ammetteva un solo file alla volta — per popolare
   *   una galleria con 30 foto bisognava cliccare 30 volte. Multi-upload
   *   attivo solo per il tipo {@code GALLERY} (per gli altri tipi —
   *   PDF, slide, foto singola, ecc. — single-file resta corretto).
   *
   *   Upload sequenziale (no Promise.all): il backend assegna la
   *   {@code position} server-side e vogliamo che l'ordine in cui
   *   l'utente seleziona i file = ordine nella galleria. Eventuali
   *   errori su un singolo file vengono raccolti e mostrati in coda
   *   senza interrompere la batch.
   */
  const handleAttachFiles = async (files: File[]) => {
    if (!files.length) return;
    setUploading(true);
    setError(null);
    const errors: string[] = [];
    let okCount = 0;
    const titleForBatch = addTitle.trim();
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const media = await api.media.upload(file);
        await api.eventi.media.attach(slug, {
          mediaType: addType,
          mediaId: media.id,
          // Solo il primo file della batch eredita il titolo digitato — un
          // titolo unico per N foto non ha senso, e si puo' editare dopo.
          title: i === 0 && titleForBatch ? titleForBatch : undefined,
        });
        okCount++;
      } catch (err) {
        errors.push(`${file.name}: ${err instanceof Error ? err.message : "errore"}`);
      }
    }
    if (errors.length) setError(errors.join(" — "));
    if (okCount > 0) {
      const labelInfo = TYPE_LABEL[addType];
      const msg = okCount === 1
        ? `${labelInfo.icon} ${labelInfo.label} aggiunto: ${files[0].name}`
        : `${labelInfo.icon} ${okCount} ${labelInfo.label.toLowerCase()} aggiunte alla galleria`;
      setLastAdded(msg);
      setTimeout(() => setLastAdded(null), 4000);
    }
    setAddTitle("");
    setUploading(false);
    if (fileRef.current) fileRef.current.value = "";
    load();
  };

  const handleDelete = async (itemId: number) => {
    if (!confirm("Rimuovere questo allegato?")) return;
    try {
      await api.eventi.media.detach(slug, itemId);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nell'eliminazione");
    }
  };

  const handleMove = async (itemId: number, dir: -1 | 1) => {
    const idx = items.findIndex((i) => i.id === itemId);
    const swap = idx + dir;
    if (idx < 0 || swap < 0 || swap >= items.length) return;
    // Swap locale per UI reattiva, poi persist
    const next = [...items];
    [next[idx], next[swap]] = [next[swap], next[idx]];
    setItems(next);
    try {
      await api.eventi.media.reorder(slug, next.map((i) => i.id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nel riordino");
      load(); // ripristina dal server
    }
  };

  const startEdit = (it: EventoMediaItemDto) => {
    setEditId(it.id);
    setEditTitle(it.title ?? "");
    setEditCaption(it.caption ?? "");
  };

  const saveEdit = async () => {
    if (editId == null) return;
    try {
      await api.eventi.media.update(slug, editId, {
        title: editTitle,
        caption: editCaption,
      });
      setEditId(null);
      load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Errore nel salvataggio");
    }
  };

  const isUrlType = addType === "VIDEO_URL" || addType === "PRESS_URL";
  const accept = TYPE_LABEL[addType].accept;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-neutral-700">Allegati media</h3>
          <p className="text-xs text-neutral-400">
            Video (URL o file), gallerie, foto, PDF, slide, note. Appaiono come icone
            sotto la miniatura dell&apos;evento in homepage.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowPressAi(true)}
          disabled={uploading}
          title="Cerca articoli pubblicati online su questo evento e proponili come allegati"
          className="flex-shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-2 text-xs font-semibold text-purple-700 hover:bg-purple-100 disabled:opacity-50"
        >
          🤖 Recupera dalla stampa con AI
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</div>
      )}
      {lastAdded && !error && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-700 flex items-center gap-2">
          <span className="text-base">✓</span>
          <span className="flex-1">{lastAdded}</span>
          <span className="text-[10px] text-emerald-600 italic">Aggiungi un altro allegato qui sotto ↓</span>
        </div>
      )}

      {/* Form aggiungi */}
      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2">
        <div className="grid sm:grid-cols-[minmax(0,180px)_1fr] gap-2">
          <select
            value={addType}
            onChange={(e) => { setAddType(e.target.value as EventoMediaType); setAddUrl(""); }}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm bg-white focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          >
            {(Object.keys(TYPE_LABEL) as EventoMediaType[]).map((t) => (
              <option key={t} value={t}>{TYPE_LABEL[t].icon} {TYPE_LABEL[t].label}</option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Titolo (opzionale)"
            value={addTitle}
            onChange={(e) => setAddTitle(e.target.value)}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
          />
        </div>
        <p className="text-[11px] text-neutral-500">{TYPE_LABEL[addType].hint}</p>
        {isUrlType ? (
          <div className="flex gap-2">
            <input
              type="url"
              placeholder={addType === "PRESS_URL" ? "https://www.giornale.it/articolo/…" : "https://www.youtube.com/watch?v=…"}
              value={addUrl}
              onChange={(e) => setAddUrl(e.target.value)}
              className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
            />
            <button
              type="button"
              onClick={handleAttachUrl}
              disabled={uploading || !addUrl.trim()}
              className="bg-[#1a3a5c] text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-[#2a5a8c] disabled:opacity-50 whitespace-nowrap"
            >
              {uploading ? "…" : "Aggiungi"}
            </button>
          </div>
        ) : (
          // Fragment per ammettere sia l'input riga sia l'hint multi-select
          // sotto come due elementi adiacenti nel ramo "else" del ternario.
          <>
            <div className="flex gap-2">
              <input
                ref={fileRef}
                type="file"
                accept={accept}
                // BUG-FIX gallery-multi-upload: multi-select solo per le
                // gallerie (per gli altri tipi un solo file ha senso). Il
                // picker OS apre con Shift/Ctrl/Cmd per selezione multipla.
                multiple={addType === "GALLERY"}
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length === 0) return;
                  if (addType === "GALLERY") {
                    handleAttachFiles(files);
                  } else {
                    handleAttachFile(files[0]);
                  }
                }}
                className="flex-1 text-xs text-neutral-500 file:mr-3 file:rounded-lg file:border file:border-neutral-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-neutral-700 hover:file:bg-neutral-50"
                disabled={uploading}
              />
              {uploading && <span className="text-xs text-neutral-500 self-center">Upload in corso…</span>}
            </div>
            {addType === "GALLERY" && (
              <p className="text-[11px] text-emerald-700">
                💡 Selezione multipla attiva: tieni premuto <kbd className="px-1 py-0.5 bg-white border border-neutral-300 rounded text-[10px]">Ctrl</kbd>
                <span className="opacity-60"> (Windows/Linux) o </span>
                <kbd className="px-1 py-0.5 bg-white border border-neutral-300 rounded text-[10px]">⌘</kbd>
                <span className="opacity-60"> (Mac) per scegliere piu&apos; foto in un colpo solo.</span>
              </p>
            )}
          </>
        )}
      </div>

      {/* Lista allegati */}
      {loading ? (
        <div className="text-xs text-neutral-400 py-3">Caricamento allegati…</div>
      ) : items.length === 0 ? (
        <div className="text-xs text-neutral-400 py-3 italic">Nessun allegato. Aggiungi il primo qui sopra.</div>
      ) : (
        <ul className="space-y-2">
          {items.map((it, idx) => {
            const prev = previewFor(it);
            const isEditing = editId === it.id;
            return (
              <li key={it.id} className="flex items-start gap-3 rounded-lg border border-neutral-200 bg-white p-2">
                {/* Thumbnail / icona */}
                <div className="w-14 h-14 flex-shrink-0 rounded-lg overflow-hidden border border-neutral-200 bg-neutral-50 flex items-center justify-center text-2xl">
                  {prev.kind === "img" && prev.src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={prev.src} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span>{prev.icon}</span>
                  )}
                </div>

                {/* Corpo */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] uppercase font-semibold bg-neutral-100 text-neutral-600 px-1.5 py-0.5 rounded">
                      {TYPE_LABEL[it.mediaType].icon} {TYPE_LABEL[it.mediaType].label}
                    </span>
                    {it.externalUrl && (
                      <a href={it.externalUrl} target="_blank" rel="noopener noreferrer"
                        className="text-[11px] text-[#4a90c4] hover:underline truncate max-w-[200px]">
                        {it.externalUrl}
                      </a>
                    )}
                    {it.media && (
                      <span className="text-[11px] text-neutral-500 truncate">{it.media.filename}</span>
                    )}
                  </div>
                  {isEditing ? (
                    <div className="mt-1 space-y-1">
                      <input
                        type="text"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        placeholder="Titolo"
                        className="w-full rounded border border-neutral-300 px-2 py-1 text-xs focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
                      />
                      <textarea
                        value={editCaption}
                        onChange={(e) => setEditCaption(e.target.value)}
                        placeholder="Didascalia"
                        rows={2}
                        className="w-full rounded border border-neutral-300 px-2 py-1 text-xs focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
                      />
                      <div className="flex gap-1">
                        <button type="button" onClick={saveEdit}
                          className="text-[11px] bg-emerald-600 text-white px-2 py-1 rounded hover:bg-emerald-700">Salva</button>
                        <button type="button" onClick={() => setEditId(null)}
                          className="text-[11px] text-neutral-500 hover:text-neutral-700 px-2 py-1">Annulla</button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {it.title && <div className="text-sm font-medium text-neutral-800 mt-0.5 truncate">{it.title}</div>}
                      {it.caption && <div className="text-xs text-neutral-500 mt-0.5 line-clamp-2">{it.caption}</div>}
                    </>
                  )}
                </div>

                {/* Azioni */}
                {!isEditing && (
                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button type="button" onClick={() => handleMove(it.id, -1)} disabled={idx === 0}
                      title="Sposta su"
                      className="w-7 h-7 text-neutral-500 hover:text-[#1a3a5c] hover:bg-neutral-100 rounded disabled:opacity-30 disabled:cursor-not-allowed">↑</button>
                    <button type="button" onClick={() => handleMove(it.id, +1)} disabled={idx === items.length - 1}
                      title="Sposta giu'"
                      className="w-7 h-7 text-neutral-500 hover:text-[#1a3a5c] hover:bg-neutral-100 rounded disabled:opacity-30 disabled:cursor-not-allowed">↓</button>
                    <button type="button" onClick={() => startEdit(it)}
                      title="Modifica"
                      className="w-7 h-7 text-[#4a90c4] hover:bg-neutral-100 rounded">✎</button>
                    <button type="button" onClick={() => handleDelete(it.id)}
                      title="Elimina"
                      className="w-7 h-7 text-red-500 hover:bg-red-50 rounded">🗑</button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {showPressAi && (
        <EventoPressAiModal
          slug={slug}
          existingItems={items}
          onClose={() => setShowPressAi(false)}
          onAttached={(count) => {
            setLastAdded(`📰 ${count} articol${count === 1 ? "o" : "i"} di stampa allegat${count === 1 ? "o" : "i"} dall'AI`);
            setTimeout(() => setLastAdded(null), 5000);
            load();
          }}
        />
      )}
    </div>
  );
}
