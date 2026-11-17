"use client";

import { useRef, useState, useEffect, useCallback } from "react";
import { type Block, type CardsBlockData, type HeroCarouselBlockData, type HeroCarouselManualItem, type YoutubeGalleryBlockData, type SocialCtaBlockData, type MediaStripBlockData, type MediaStripItem, type ImageGalleryBlockData, type VideoGalleryBlockData, type AudioGalleryBlockData, type QuoteGalleryBlockData, type HomeBlockRefBlockData } from "./types";
import { api, type EventoDto, type ApprofondimentoDto, type HomeBlockDto } from "@/lib/api";

interface BlockSettingsPanelProps {
  block: Block;
  onChange: (block: Block) => void;
}

/* ── Helpers ─────────────────────────────────────────────── */

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-wider mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none"
    />
  );
}

function ColorInput({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <Field label={label}>
      <div className="flex gap-2 items-center">
        <input
          type="color"
          value={value || "#000000"}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-8 rounded cursor-pointer border border-neutral-200"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#000000"
          className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs font-mono focus:border-[#4a90c4] outline-none"
        />
      </div>
    </Field>
  );
}

function ImageUpload({ value, onChange, label }: { value: string; onChange: (url: string) => void; label: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const media = await api.media.upload(file);
      const url = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
      onChange(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore upload");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Field label={label}>
      {value && (
        <div className="relative mb-2 rounded-lg overflow-hidden border border-neutral-200">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={value} alt="" className="w-full h-24 object-cover" />
          <button
            type="button"
            onClick={() => onChange("")}
            className="absolute top-1 right-1 bg-red-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs"
          >
            ×
          </button>
        </div>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-1.5 rounded border border-dashed border-neutral-300 text-xs text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors disabled:opacity-50"
        >
          {uploading ? "Caricamento…" : value ? "Cambia" : "Carica"}
        </button>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="o incolla URL"
          className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs focus:border-[#4a90c4] outline-none"
        />
      </div>
      <input ref={inputRef} type="file" className="hidden" accept="image/*" onChange={handleUpload} />
    </Field>
  );
}

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2 mb-3 cursor-pointer">
      <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)}
        className="rounded border-neutral-300 text-[#4a90c4] focus:ring-[#4a90c4]" />
      <span className="text-xs text-neutral-600">{label}</span>
    </label>
  );
}

/**
 * Upload file generico per slide/document: supporta upload via api.media.upload
 * + input manuale URL. Mostra anteprima/nome file corrente se valorizzato.
 */
function FileUpload({ label, accept, url, filename, onChange }: {
  label: string;
  accept: string;
  url: string;
  filename: string;
  onChange: (url: string, filename: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const media = await api.media.upload(file);
      const resolved = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
      onChange(resolved, media.filename || file.name);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Errore upload");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <Field label={label}>
      {url && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2">
          <span className="text-xl">📎</span>
          <span className="flex-1 text-xs text-neutral-600 truncate">{filename || url}</span>
          <button type="button" onClick={() => onChange("", "")}
            className="text-red-500 hover:text-red-700 text-xs">✕</button>
        </div>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-1.5 rounded border border-dashed border-neutral-300 text-xs text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors disabled:opacity-50"
        >
          {uploading ? "Caricamento…" : url ? "Cambia" : "Carica file"}
        </button>
        <input
          type="text"
          value={url}
          onChange={(e) => onChange(e.target.value, filename)}
          placeholder="o incolla URL"
          className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs focus:border-[#4a90c4] outline-none"
        />
      </div>
      <input ref={inputRef} type="file" className="hidden" accept={accept} onChange={handleUpload} />
    </Field>
  );
}

/**
 * Aggiunge un'immagine alla galleria: via upload (multi-file), drag&drop
 * di più file contemporaneamente, o incollando un URL.
 */
function GalleryAdder({ onAdd }: { onAdd: (url: string) => void }) {
  return (
    <MediaMultiAdder
      onAdd={onAdd}
      accept="image/*"
      uploadLabel="Carica foto"
      urlPlaceholder="o incolla URL immagine e premi +"
      dropLabel="Trascina qui le immagini (anche più file)"
    />
  );
}

/**
 * Componente riutilizzabile per aggiungere media a gallerie:
 * supporta upload multi-file, drag&drop multiplo e inserimento URL manuale.
 */
function MediaMultiAdder({
  onAdd,
  accept,
  uploadLabel,
  urlPlaceholder,
  dropLabel,
}: {
  onAdd: (url: string) => void;
  accept: string;
  uploadLabel: string;
  urlPlaceholder: string;
  dropLabel: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [urlDraft, setUrlDraft] = useState("");
  const [dragOver, setDragOver] = useState(false);

  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (files.length === 0) return;
      // Se l'utente sta trascinando un mix, filtra quelli accettati
      const mimePrefix = accept.endsWith("/*") ? accept.slice(0, -1) : null;
      const filtered = mimePrefix
        ? files.filter((f) => f.type.startsWith(mimePrefix))
        : files;
      if (filtered.length === 0) {
        alert(`Nessun file compatibile (${accept}) nei file trascinati.`);
        return;
      }
      setUploading(true);
      setProgress({ done: 0, total: filtered.length });
      try {
        for (let i = 0; i < filtered.length; i++) {
          const file = filtered[i];
          const media = await api.media.upload(file);
          const resolved = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
          onAdd(resolved);
          setProgress({ done: i + 1, total: filtered.length });
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : "Errore upload");
      } finally {
        setUploading(false);
        setProgress(null);
        if (inputRef.current) inputRef.current.value = "";
      }
    },
    [accept, onAdd],
  );

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    void uploadFiles(Array.from(e.target.files ?? []));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
    const files = Array.from(e.dataTransfer?.files ?? []);
    void uploadFiles(files);
  };

  return (
    <div
      className={`flex flex-col gap-1 border-t border-dashed pt-2 mt-1 transition-colors ${
        dragOver ? "border-[#4a90c4] bg-[#4a90c4]/5 rounded-lg px-2" : "border-neutral-200"
      }`}
      onDragEnter={(e) => { e.preventDefault(); e.stopPropagation(); setDragOver(true); }}
      onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); setDragOver(true); }}
      onDragLeave={(e) => {
        e.preventDefault(); e.stopPropagation();
        // Evita flicker quando si passa sopra un figlio
        if (e.currentTarget.contains(e.relatedTarget as Node)) return;
        setDragOver(false);
      }}
      onDrop={handleDrop}
    >
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="px-3 py-1.5 rounded border border-dashed border-neutral-300 text-xs text-neutral-500 hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors disabled:opacity-50"
        >
          {uploading
            ? progress
              ? `Caricamento ${progress.done}/${progress.total}…`
              : "Caricamento…"
            : `+ ${uploadLabel}`}
        </button>
        <input
          type="text"
          value={urlDraft}
          onChange={(e) => setUrlDraft(e.target.value)}
          placeholder={urlPlaceholder}
          className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs focus:border-[#4a90c4] outline-none"
          onKeyDown={(e) => {
            if (e.key === "Enter" && urlDraft.trim()) {
              e.preventDefault();
              onAdd(urlDraft.trim());
              setUrlDraft("");
            }
          }}
        />
        <button
          type="button"
          disabled={!urlDraft.trim()}
          onClick={() => { onAdd(urlDraft.trim()); setUrlDraft(""); }}
          className="px-2.5 py-1 rounded bg-[#4a90c4] text-white text-xs font-medium hover:bg-[#1a3a5c] disabled:opacity-40"
        >+</button>
      </div>
      <div className={`text-[10px] text-center py-1 ${dragOver ? "text-[#4a90c4] font-semibold" : "text-neutral-400"}`}>
        {dragOver ? "Rilascia per caricare" : `💡 ${dropLabel}`}
      </div>
      <input ref={inputRef} type="file" className="hidden" accept={accept} multiple onChange={handleUpload} />
    </div>
  );
}

/* ── Settings per tipo di blocco ──────────────────────────── */

export function BlockSettingsPanel({ block, onChange }: BlockSettingsPanelProps) {
  const update = <K extends keyof Block["props"]>(key: K, value: unknown) => {
    onChange({ ...block, props: { ...block.props, [key]: value } } as Block);
  };

  return (
    <div className="bg-white border border-neutral-200 rounded-xl p-4 space-y-1 text-sm max-h-[70vh] overflow-y-auto">
      {block.type === "text" && (
        <>
          <p className="text-xs text-neutral-400 mb-2">
            Modifica il testo direttamente nel blocco a sinistra.
          </p>
          <Field label="Classi CSS aggiuntive">
            <Input value={(block.props as { className?: string }).className || ""} onChange={(v) => update("className" as never, v)} placeholder="es. bg-neutral-50 p-6 rounded-xl" />
          </Field>
        </>
      )}

      {block.type === "image" && (
        <>
          <ImageUpload label="Immagine" value={block.props.src} onChange={(v) => update("src" as never, v)} />
          <Field label="Testo alternativo">
            <Input value={block.props.alt} onChange={(v) => update("alt" as never, v)} placeholder="Descrizione per accessibilità" />
          </Field>
          <Field label="Didascalia">
            <Input value={block.props.caption || ""} onChange={(v) => update("caption" as never, v)} placeholder="Didascalia opzionale" />
          </Field>
          <Toggle label="Angoli arrotondati" value={block.props.rounded ?? true} onChange={(v) => update("rounded" as never, v)} />
          <Toggle label="Ombra" value={block.props.shadow ?? true} onChange={(v) => update("shadow" as never, v)} />
        </>
      )}

      {block.type === "hero" && (
        <>
          <Field label="Titolo">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>
          <Field label="Sottotitolo">
            <Input value={block.props.subtitle || ""} onChange={(v) => update("subtitle" as never, v)} />
          </Field>
          <ImageUpload label="Immagine di sfondo" value={block.props.bgImage || ""} onChange={(v) => update("bgImage" as never, v)} />
          <ColorInput label="Colore sfondo" value={block.props.bgColor || "#1a3a5c"} onChange={(v) => update("bgColor" as never, v)} />
          <ColorInput label="Colore testo" value={block.props.textColor || "#ffffff"} onChange={(v) => update("textColor" as never, v)} />
          <Field label="Allineamento">
            <select value={block.props.align || "center"} onChange={(e) => update("align" as never, e.target.value)}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm">
              <option value="left">Sinistra</option>
              <option value="center">Centro</option>
              <option value="right">Destra</option>
            </select>
          </Field>
          <Field label="Testo bottone">
            <Input value={block.props.ctaText || ""} onChange={(v) => update("ctaText" as never, v)} placeholder="es. Scopri di più" />
          </Field>
          <Field label="URL bottone">
            <Input value={block.props.ctaUrl || ""} onChange={(v) => update("ctaUrl" as never, v)} placeholder="/pagina" />
          </Field>
          {block.props.bgImage && (
            <Toggle label="Overlay scuro" value={block.props.overlay ?? true} onChange={(v) => update("overlay" as never, v)} />
          )}
        </>
      )}

      {block.type === "columns" && (
        <>
          <p className="text-xs text-neutral-400 mb-2">Modifica i contenuti direttamente nelle colonne.</p>
          <Field label="Numero colonne">
            <div className="flex gap-1">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => {
                    const cols = block.props.columns;
                    let newCols = [...cols];
                    while (newCols.length < n) newCols.push({ html: "<p>Nuova colonna</p>" });
                    if (newCols.length > n) newCols = newCols.slice(0, n);
                    onChange({ ...block, props: { ...block.props, columns: newCols } });
                  }}
                  className={`flex-1 py-1.5 rounded text-xs font-medium border ${
                    block.props.columns.length === n
                      ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                      : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  {n} col
                </button>
              ))}
            </div>
          </Field>
        </>
      )}

      {block.type === "video" && (
        <>
          <Field label="URL Video">
            <Input value={block.props.url} onChange={(v) => update("url" as never, v)} placeholder="https://youtube.com/watch?v=..." />
          </Field>
          <Field label="Didascalia">
            <Input value={block.props.caption || ""} onChange={(v) => update("caption" as never, v)} />
          </Field>
        </>
      )}

      {block.type === "podcast" && (
        <>
          <Field label="Titolo episodio">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>
          <Field label="Nome podcast (show)">
            <Input value={block.props.showName || ""} onChange={(v) => update("showName" as never, v)} placeholder="es. Storytime Podcast" />
          </Field>
          <Field label="Descrizione">
            <textarea value={block.props.description || ""} onChange={(e) => update("description" as never, e.target.value)} rows={3}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm resize-y focus:border-[#4a90c4] outline-none" />
          </Field>
          <Field label="URL copertina">
            <Input value={block.props.coverUrl || ""} onChange={(v) => update("coverUrl" as never, v)} placeholder="https://…/cover.jpg" />
          </Field>
          <Field label="URL episodio (bottone Ascolta)">
            <Input value={block.props.listenUrl} onChange={(v) => update("listenUrl" as never, v)} placeholder="https://music.amazon.com/podcasts/…" />
          </Field>
          <Field label="Provider">
            <select value={block.props.provider || "amazon"} onChange={(e) => update("provider" as never, e.target.value)}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm">
              <option value="amazon">Amazon Music</option>
              <option value="spotify">Spotify</option>
              <option value="apple">Apple Podcasts</option>
              <option value="youtube">YouTube</option>
              <option value="other">Altro</option>
            </select>
          </Field>
          <Field label="URL embed iframe (opz., es. Spotify)">
            <Input value={block.props.embedUrl || ""} onChange={(v) => update("embedUrl" as never, v)} placeholder="https://open.spotify.com/embed/episode/…" />
          </Field>
          <Field label="Durata (opz.)">
            <Input value={block.props.duration || ""} onChange={(v) => update("duration" as never, v)} placeholder="es. 42 min" />
          </Field>
          <Field label="Data pubblicazione (opz., YYYY-MM-DD)">
            <Input value={block.props.datePublished || ""} onChange={(v) => update("datePublished" as never, v)} placeholder="2026-05-31" />
          </Field>
        </>
      )}

      {block.type === "quote" && (
        <>
          <Field label="Citazione">
            <textarea value={block.props.text} onChange={(e) => update("text" as never, e.target.value)} rows={3}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm resize-y focus:border-[#4a90c4] outline-none" />
          </Field>
          <Field label="Autore">
            <Input value={block.props.author || ""} onChange={(v) => update("author" as never, v)} placeholder="es. san Giovanni Paolo II" />
          </Field>
          <Field label="Stile">
            <select
              value={block.props.variant || "inline"}
              onChange={(e) => update("variant" as never, e.target.value)}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              <option value="inline">Inline (bordino sinistro)</option>
              <option value="section">Sezione (sfondo gradiente, centrata)</option>
            </select>
          </Field>
          <Field label="Link del blocco (opzionale)">
            <Input
              value={block.props.href || ""}
              onChange={(v) => update("href" as never, v)}
              placeholder="es. /home oppure https://ccpascal.it/home"
            />
          </Field>
          {block.props.href?.trim() && (
            <Toggle
              value={block.props.hrefNewTab ?? /^https?:\/\//i.test(block.props.href || "")}
              onChange={(v) => update("hrefNewTab" as never, v)}
              label="Apri il link in una nuova scheda"
            />
          )}
          <p className="text-[10px] text-neutral-400">
            Se compilato, l'intera citazione diventa cliccabile (URL interno con «/…» o esterno con «https://…») senza modifiche al testo.
          </p>
        </>
      )}

      {block.type === "cta" && (
        <>
          <Field label="Titolo">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>
          <Field label="Descrizione">
            <Input value={block.props.description || ""} onChange={(v) => update("description" as never, v)} />
          </Field>
          <Field label="Testo bottone">
            <Input value={block.props.buttonText} onChange={(v) => update("buttonText" as never, v)} />
          </Field>
          <Field label="URL bottone">
            <Input value={block.props.buttonUrl} onChange={(v) => update("buttonUrl" as never, v)} placeholder="/pagina" />
          </Field>
          <ColorInput label="Colore sfondo" value={block.props.bgColor || "#1a3a5c"} onChange={(v) => update("bgColor" as never, v)} />
          <ColorInput label="Colore testo" value={block.props.textColor || "#ffffff"} onChange={(v) => update("textColor" as never, v)} />
        </>
      )}

      {block.type === "spacer" && (
        <Field label="Altezza">
          <select value={block.props.height} onChange={(e) => update("height" as never, e.target.value)}
            className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm">
            <option value="1rem">Piccolo (1rem)</option>
            <option value="2rem">Medio (2rem)</option>
            <option value="3rem">Grande (3rem)</option>
            <option value="4rem">Extra (4rem)</option>
            <option value="6rem">Enorme (6rem)</option>
          </select>
        </Field>
      )}

      {block.type === "html" && (
        <>
          <p className="text-xs text-neutral-400 mb-2">
            Usa le schede nel blocco a sinistra per passare tra Anteprima, Editor visuale e Codice sorgente.
          </p>
          <Field label="Codice HTML">
            <textarea
              value={block.props.code}
              onChange={(e) => update("code" as never, e.target.value)}
              rows={12}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-xs font-mono resize-y focus:border-[#4a90c4] outline-none"
              spellCheck={false}
            />
          </Field>
          <Field label="Classi CSS aggiuntive">
            <Input value={(block.props as { className?: string }).className || ""} onChange={(v) => update("className" as never, v)} placeholder="es. bg-neutral-50 p-6 rounded-xl" />
          </Field>
        </>
      )}

      {block.type === "cards" && (
        <>
          <Field label="Colonne">
            <div className="flex gap-1">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onChange({ ...block, props: { ...block.props, columns: n } } as CardsBlockData)}
                  className={`flex-1 py-1.5 rounded text-xs font-medium border ${
                    (block.props.columns || 3) === n
                      ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                      : "bg-white text-neutral-600 border-neutral-200"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </Field>

          <div className="border-t border-neutral-100 pt-2 mt-2">
            {block.props.cards.map((card, i) => (
              <div key={i} className="mb-3 p-2 bg-neutral-50 rounded-lg border border-neutral-100">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[10px] font-bold text-neutral-400">Scheda {i + 1}</span>
                  {block.props.cards.length > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        const newCards = block.props.cards.filter((_, j) => j !== i);
                        onChange({ ...block, props: { ...block.props, cards: newCards } } as CardsBlockData);
                      }}
                      className="text-red-400 hover:text-red-600 text-[10px]"
                    >
                      Rimuovi
                    </button>
                  )}
                </div>
                <Input value={card.icon || ""} onChange={(v) => {
                  const newCards = [...block.props.cards];
                  newCards[i] = { ...newCards[i], icon: v };
                  onChange({ ...block, props: { ...block.props, cards: newCards } } as CardsBlockData);
                }} placeholder="Emoji icona (es. 🎓)" />
                <div className="h-1.5" />
                <Input value={card.title} onChange={(v) => {
                  const newCards = [...block.props.cards];
                  newCards[i] = { ...newCards[i], title: v };
                  onChange({ ...block, props: { ...block.props, cards: newCards } } as CardsBlockData);
                }} placeholder="Titolo" />
                <div className="h-1.5" />
                <Input value={card.description} onChange={(v) => {
                  const newCards = [...block.props.cards];
                  newCards[i] = { ...newCards[i], description: v };
                  onChange({ ...block, props: { ...block.props, cards: newCards } } as CardsBlockData);
                }} placeholder="Descrizione" />
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const newCards = [...block.props.cards, { icon: "📌", title: "Nuova scheda", description: "Descrizione", bgColor: "#f9fafb" }];
                onChange({ ...block, props: { ...block.props, cards: newCards } } as CardsBlockData);
              }}
              className="w-full py-1.5 border border-dashed border-neutral-200 rounded text-xs text-neutral-400 hover:text-[#4a90c4] hover:border-[#4a90c4]"
            >
              + Aggiungi scheda
            </button>
          </div>
        </>
      )}

      {block.type === "map" && (
        <>
          <Field label="Indirizzo">
            <Input value={block.props.address} onChange={(v) => update("address" as never, v)} placeholder="Via Martiri di Cervarolo 74/3, Reggio Emilia" />
          </Field>
          <Field label="URL embed Google Maps">
            <textarea
              value={block.props.embedUrl}
              onChange={(e) => update("embedUrl" as never, e.target.value)}
              rows={3}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-xs font-mono resize-y focus:border-[#4a90c4] outline-none"
              placeholder="https://www.google.com/maps/embed?pb=..."
            />
          </Field>
          <p className="text-[10px] text-neutral-400 mb-2">
            Apri Google Maps → Cerca il luogo → Condividi → Incorpora una mappa → Copia l&apos;URL dal src dell&apos;iframe
          </p>
          <Field label="Altezza (px)">
            <select value={block.props.height || 400} onChange={(e) => update("height" as never, Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm">
              <option value={250}>Piccola (250px)</option>
              <option value={400}>Media (400px)</option>
              <option value={500}>Grande (500px)</option>
            </select>
          </Field>
        </>
      )}

      {block.type === "heroCarousel" && (
        <HeroCarouselSettings block={block} onChange={onChange} />
      )}

      {block.type === "eventsGrid" && (
        <>
          <Field label="Titolo sezione">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>
          <Field label="Max eventi">
            <select
              value={block.props.maxItems ?? 10}
              onChange={(e) => update("maxItems" as never, Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              {[5, 8, 10, 15, 20].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Toggle
            label="Mostra link archivio"
            value={block.props.showArchiveLink ?? true}
            onChange={(v) => update("showArchiveLink" as never, v)}
          />
          {block.props.showArchiveLink !== false && (
            <>
              <Field label="URL archivio">
                <Input value={block.props.archiveLinkUrl || ""} onChange={(v) => update("archiveLinkUrl" as never, v)} placeholder="/eventi?filter=past" />
              </Field>
              <Field label="Testo link archivio">
                <Input value={block.props.archiveLinkText || ""} onChange={(v) => update("archiveLinkText" as never, v)} placeholder="Archivio completo →" />
              </Field>
            </>
          )}
        </>
      )}

      {block.type === "eventiEsterni" && (
        <>
          <Field label="Titolo sezione">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>
          <Field label="Max eventi (1-3 consigliato)">
            <select
              value={block.props.maxItems ?? 3}
              onChange={(e) => update("maxItems" as never, Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              {[1, 2, 3, 4, 6].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Toggle
            label="Mostra link alla lista segnalati"
            value={block.props.showArchiveLink ?? true}
            onChange={(v) => update("showArchiveLink" as never, v)}
          />
          {block.props.showArchiveLink !== false && (
            <>
              <Field label="URL lista">
                <Input value={block.props.archiveLinkUrl || ""} onChange={(v) => update("archiveLinkUrl" as never, v)} placeholder="/eventi?filter=segnalati" />
              </Field>
              <Field label="Testo link">
                <Input value={block.props.archiveLinkText || ""} onChange={(v) => update("archiveLinkText" as never, v)} placeholder="Vedi altri →" />
              </Field>
            </>
          )}
          <p className="text-[10px] text-neutral-400">La sezione sparisce automaticamente se non ci sono eventi segnalati pubblicati e futuri.</p>
        </>
      )}

      {block.type === "eventoPromo" && (
        <>
          <Field label="Tipo">
            <select
              value={block.props.kind}
              onChange={(e) => update("kind" as never, e.target.value)}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              <option value="evento">Nostro evento</option>
              <option value="esterno">Evento segnalato (esterno)</option>
            </select>
          </Field>
          <Field label="Slug dell'evento da promuovere">
            <Input
              value={block.props.slug}
              onChange={(v) => update("slug" as never, v)}
              placeholder="es. concerto-di-natale-2026"
            />
          </Field>
          <Field label="Intestazione (opzionale)">
            <Input value={block.props.heading || ""} onChange={(v) => update("heading" as never, v)} placeholder="Ti consigliamo" />
          </Field>
          <p className="text-[10px] text-neutral-400">
            Lo slug è quello nell&apos;URL della pagina evento (per i segnalati, lo slug dell&apos;evento esterno). Il widget si può inserire qui in homepage o nel contenuto a blocchi di un evento/approfondimento.
          </p>
        </>
      )}

      {block.type === "youtubeGallery" && (
        <YoutubeGallerySettings block={block as YoutubeGalleryBlockData} onChange={onChange} />
      )}

      {block.type === "donationBanner" && (
        <>
          <Field label="Titolo">
            <textarea value={block.props.title} onChange={(e) => update("title" as never, e.target.value)} rows={2}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm resize-y focus:border-[#4a90c4] outline-none" />
          </Field>
          <Field label="Codice Fiscale">
            <Input value={block.props.codiceFiscale} onChange={(v) => update("codiceFiscale" as never, v)} placeholder="91010820354" />
          </Field>
          <Field label="Testo bottone">
            <Input value={block.props.ctaText} onChange={(v) => update("ctaText" as never, v)} placeholder="Sostienici" />
          </Field>
          <Field label="URL bottone">
            <Input value={block.props.ctaUrl} onChange={(v) => update("ctaUrl" as never, v)} placeholder="/sostienici" />
          </Field>
          <Field label="URL logo">
            <Input value={block.props.logoUrl || ""} onChange={(v) => update("logoUrl" as never, v)} placeholder="/logo.png" />
          </Field>
          <ColorInput label="Colore sfondo" value={block.props.bgColor || "#1a3a5c"} onChange={(v) => update("bgColor" as never, v)} />
        </>
      )}

      {block.type === "approfondimentiGrid" && (
        <>
          <Field label="Titolo sezione">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>
          <Field label="Max approfondimenti">
            <select
              value={block.props.maxItems ?? 6}
              onChange={(e) => update("maxItems" as never, Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              {[3, 4, 6, 8, 9, 12].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Field label="Colonne">
            <div className="flex gap-1">
              {[2, 3, 4].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => update("columns" as never, n)}
                  className={`flex-1 py-1.5 rounded text-xs font-medium border ${
                    (block.props.columns || 3) === n
                      ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                      : "bg-white text-neutral-600 border-neutral-200"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </Field>
          <Toggle
            label="Mostra link archivio"
            value={block.props.showArchiveLink ?? true}
            onChange={(v) => update("showArchiveLink" as never, v)}
          />
          {block.props.showArchiveLink !== false && (
            <>
              <Field label="URL archivio">
                <Input value={block.props.archiveLinkUrl || ""} onChange={(v) => update("archiveLinkUrl" as never, v)} placeholder="/approfondimenti" />
              </Field>
              <Field label="Testo link archivio">
                <Input value={block.props.archiveLinkText || ""} onChange={(v) => update("archiveLinkText" as never, v)} placeholder="Tutti →" />
              </Field>
            </>
          )}
        </>
      )}

      {block.type === "socialCta" && (
        <SocialCtaSettings block={block as SocialCtaBlockData} onChange={onChange} />
      )}

      {block.type === "speakersCloud" && (
        <>
          <Field label="Titolo sezione">
            <Input value={block.props.title} onChange={(v) => update("title" as never, v)} />
          </Field>

          <Field label="Variante grafica">
            <select
              value={block.props.variant ?? "full"}
              onChange={(e) => update("variant" as never, e.target.value as "full" | "compact")}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              <option value="full">☁️ Full — tag cloud classico</option>
              <option value="compact">📜 Compatta — card con scroll lento</option>
            </select>
            <p className="text-[10px] text-neutral-500 mt-1">
              La variante compatta mostra i relatori in una card con scorrimento verticale automatico (pausa al passaggio del mouse).
            </p>
          </Field>

          {(block.props.variant ?? "full") === "compact" && (
            <div className="border border-sky-200 bg-sky-50/50 rounded-lg p-3 space-y-2">
              <span className="text-[10px] font-bold text-sky-700 uppercase tracking-wider block">
                📜 Opzioni compatta
              </span>
              <Field label="Altezza massima (CSS, es. 20rem)">
                <Input
                  value={block.props.compactMaxHeight ?? "20rem"}
                  onChange={(v) => update("compactMaxHeight" as never, v)}
                />
              </Field>
              <Toggle
                label="Mostra link archivio"
                value={block.props.showArchiveLink ?? true}
                onChange={(v) => update("showArchiveLink" as never, v)}
              />
              <Field label="URL archivio">
                <Input
                  value={block.props.archiveLinkUrl ?? "/eventi"}
                  onChange={(v) => update("archiveLinkUrl" as never, v)}
                />
              </Field>
            </div>
          )}

          <p className="text-xs text-neutral-400">
            I relatori vengono caricati automaticamente dal database con il conteggio eventi.
          </p>
        </>
      )}

      {block.type === "mediaStrip" && (
        <MediaStripSettings block={block} onChange={onChange} />
      )}

      {block.type === "imageGallery" && (
        <ImageGallerySettings block={block} onChange={onChange} />
      )}
      {block.type === "videoGallery" && (
        <VideoGallerySettings block={block} onChange={onChange} />
      )}
      {block.type === "audioGallery" && (
        <AudioGallerySettings block={block} onChange={onChange} />
      )}
      {block.type === "quoteGallery" && (
        <QuoteGallerySettings block={block} onChange={onChange} />
      )}
      {block.type === "homeBlockRef" && (
        <HomeBlockRefSettings block={block} onChange={onChange} />
      )}
    </div>
  );
}

/* ── Hero Carousel Settings ──────────────────────────── */

function HeroCarouselSettings({ block, onChange }: { block: HeroCarouselBlockData; onChange: (b: Block) => void }) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchType, setSearchType] = useState<"evento" | "approfondimento" | "eventoEsterno">("evento");
  const [searchResults, setSearchResults] = useState<Array<{ type: "evento" | "approfondimento" | "eventoEsterno"; slug: string; label: string }>>([]);
  const [searching, setSearching] = useState(false);

  const updateProp = <K extends keyof HeroCarouselBlockData["props"]>(key: K, value: HeroCarouselBlockData["props"][K]) => {
    onChange({ ...block, props: { ...block.props, [key]: value } } as HeroCarouselBlockData);
  };

  const doSearch = useCallback(async () => {
    if (!searchQuery.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      if (searchType === "evento") {
        const res = await api.eventi.list({ size: 10 });
        const filtered = res.items.filter((e) =>
          e.titolo.toLowerCase().includes(searchQuery.toLowerCase())
        );
        setSearchResults(filtered.map((e) => ({
          type: "evento" as const,
          slug: e.slug,
          label: e.titolo,
        })));
      } else if (searchType === "eventoEsterno") {
        const res = await api.eventiEsterni.list({ size: 20 });
        const filtered = res.items.filter((e) =>
          (e.title ?? "").toLowerCase().includes(searchQuery.toLowerCase())
        );
        setSearchResults(filtered.map((e) => ({
          type: "eventoEsterno" as const,
          slug: e.slug,
          label: e.title,
        })));
      } else {
        const res = await api.approfondimenti.list({ size: 20 });
        const filtered = res.items.filter((a) =>
          a.titolo.toLowerCase().includes(searchQuery.toLowerCase())
        );
        setSearchResults(filtered.map((a) => ({
          type: "approfondimento" as const,
          slug: a.slug,
          label: a.titolo,
        })));
      }
    } catch {
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  }, [searchQuery, searchType]);

  // Debounce search
  useEffect(() => {
    if (!searchQuery.trim()) { setSearchResults([]); return; }
    const t = setTimeout(doSearch, 400);
    return () => clearTimeout(t);
  }, [searchQuery, searchType, doSearch]);

  const items = block.props.manualItems ?? [];

  const addItem = (item: HeroCarouselManualItem) => {
    // Evita duplicati
    if (items.some((i) => i.type === item.type && i.slug === item.slug)) return;
    updateProp("manualItems", [...items, item]);
  };

  const removeItem = (index: number) => {
    updateProp("manualItems", items.filter((_, i) => i !== index));
  };

  const moveItem = (index: number, direction: "up" | "down") => {
    const newItems = [...items];
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= newItems.length) return;
    [newItems[index], newItems[newIndex]] = [newItems[newIndex], newItems[index]];
    updateProp("manualItems", newItems);
  };

  return (
    <>
      <Field label="Modalità">
        <select
          value={block.props.mode}
          onChange={(e) => updateProp("mode", e.target.value as "automatic" | "manual")}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        >
          <option value="automatic">🤖 Automatico</option>
          <option value="manual">✋ Manuale</option>
        </select>
      </Field>

      <Field label="Variante grafica">
        <select
          value={block.props.variant ?? "full"}
          onChange={(e) => updateProp("variant", e.target.value as "full" | "compact")}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        >
          <option value="full">🖼️ Full — altezza piena (default)</option>
          <option value="compact">📐 Compatta — più discreta</option>
        </select>
        <p className="text-[10px] text-neutral-500 mt-1">
          La variante compatta riduce altezza e tipografia: utile su homepage dense o quando il carosello è secondario.
        </p>
      </Field>

      <Toggle
        label="Mostra slide di apertura"
        value={block.props.showApertura ?? true}
        onChange={(v) => updateProp("showApertura", v)}
      />

      <div className="border border-amber-200 bg-amber-50/50 rounded-lg p-3 space-y-2">
        <span className="text-[10px] font-bold text-amber-700 uppercase tracking-wider block">
          🎨 Layout slide evento
        </span>
        <Field label="Cosa mostrare accanto al titolo">
          <select
            value={block.props.eventoLayout ?? "media-and-photo"}
            onChange={(e) => updateProp("eventoLayout", e.target.value as "media-and-photo" | "media-only" | "photo-only" | "gallery-only")}
            className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
          >
            <option value="media-and-photo">🎬 Video + Foto (media principale + thumb foto)</option>
            <option value="media-only">▶️ Solo video / media (nessuna foto)</option>
            <option value="photo-only">🖼 Solo foto dell&apos;evento (nessun video)</option>
            <option value="gallery-only">🗂 Solo galleria di foto (foto + gallery + volantino)</option>
          </select>
        </Field>
        <p className="text-[10px] text-neutral-500">
          Si applica a tutte le slide di tipo evento. In modalità &quot;Solo galleria&quot; vengono combinate in un carosello: foto principale + gallery + volantino + foto dai media allegati dell&apos;evento.
        </p>
      </div>

      {(block.props.showApertura ?? true) && (
        <div className="border border-indigo-200 bg-indigo-50/50 rounded-lg p-3 space-y-2">
          <span className="text-[10px] font-bold text-indigo-600 uppercase tracking-wider block">
            🎬 Personalizza Apertura
          </span>
          <Field label="Posizione nel carosello">
            <select
              value={block.props.aperturaPosition ?? 0}
              onChange={(e) => updateProp("aperturaPosition", Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              <option value={0}>🥇 Prima slide (in cima)</option>
              <option value={1}>Dopo la 1ª slide</option>
              <option value={2}>Dopo la 2ª slide</option>
              <option value={3}>Dopo la 3ª slide</option>
              <option value={5}>Dopo la 5ª slide</option>
              <option value={999}>🔚 Ultima slide (in coda)</option>
            </select>
          </Field>
          <Field label="Titolo (usa \\n per andare a capo)">
            <Input
              value={block.props.aperturaTitle || ""}
              onChange={(v) => updateProp("aperturaTitle", v)}
              placeholder="Una fede che\ndiventa cultura"
            />
          </Field>
          <Field label="Sottotitolo">
            <Input
              value={block.props.aperturaSubtitle || ""}
              onChange={(v) => updateProp("aperturaSubtitle", v)}
              placeholder="Centro Culturale Blaise Pascal — Reggio Emilia, dal 1986"
            />
          </Field>
          <Field label="Testo bottone CTA">
            <Input
              value={block.props.aperturaCta || ""}
              onChange={(v) => updateProp("aperturaCta", v)}
              placeholder="Scopri chi siamo"
            />
          </Field>
          <Field label="URL bottone CTA">
            <Input
              value={block.props.aperturaCtaUrl || ""}
              onChange={(v) => updateProp("aperturaCtaUrl", v)}
              placeholder="/chi-siamo"
            />
          </Field>
          <ImageUpload
            label="Immagine di sfondo"
            value={block.props.aperturaImage || ""}
            onChange={(v) => updateProp("aperturaImage", v)}
          />

          {/* Media embed */}
          <div className="border-t border-indigo-200 pt-2 mt-2">
            <span className="text-[10px] font-bold text-purple-600 uppercase tracking-wider block mb-2">
              📎 Media Integrato (opzionale)
            </span>
            <Field label="Tipo media">
              <select
                value={block.props.aperturaMedia?.type || ""}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val) {
                    updateProp("aperturaMedia", undefined);
                  } else {
                    // Preserva campi già compilati quando possibile
                    updateProp("aperturaMedia", {
                      ...(block.props.aperturaMedia ?? {}),
                      type: val as NonNullable<typeof block.props.aperturaMedia>["type"],
                    });
                  }
                }}
                className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
              >
                <option value="">Nessun media</option>
                <option value="video">▶️ Video (YouTube o URL diretto)</option>
                <option value="pdf">📄 PDF / Documento</option>
                <option value="slide">📊 Diapositive</option>
                <option value="document">📎 Documento generico</option>
                <option value="gallery">🖼 Galleria di foto</option>
                <option value="quote">💬 Citazione</option>
                <option value="podcast">🎙️ Podcast / Audio</option>
              </select>
            </Field>
            {block.props.aperturaMedia?.type && (() => {
              const m = block.props.aperturaMedia!;
              const setM = (patch: Partial<typeof m>) => updateProp("aperturaMedia", { ...m, ...patch });

              // ── URL-based media (video, pdf, podcast) ──
              if (m.type === "video" || m.type === "pdf" || m.type === "podcast") {
                return (
                  <>
                    <Field label={
                      m.type === "video" ? "URL Video (YouTube, Vimeo, o diretto)" :
                      m.type === "pdf" ? "URL del PDF" :
                      "URL Podcast (Spotify embed, MP3, o URL audio)"
                    }>
                      <Input
                        value={m.url || ""}
                        onChange={(v) => setM({ url: v })}
                        placeholder={
                          m.type === "video" ? "https://youtube.com/watch?v=..." :
                          m.type === "pdf" ? "https://example.com/documento.pdf" :
                          "https://open.spotify.com/episode/..."
                        }
                      />
                    </Field>
                    <Field label="Titolo media (opzionale)">
                      <Input
                        value={m.title || ""}
                        onChange={(v) => setM({ title: v })}
                        placeholder={
                          m.type === "video" ? "Titolo del video" :
                          m.type === "pdf" ? "Nome del documento" :
                          "Titolo dell'episodio"
                        }
                      />
                    </Field>
                    <p className="text-[10px] text-neutral-400">
                      {m.type === "video" && "Supporta: YouTube, link diretti a file video. Il video apparirà a fianco del titolo."}
                      {m.type === "pdf" && "Il PDF apparirà come card cliccabile che apre il documento in una nuova scheda."}
                      {m.type === "podcast" && "Supporta: Spotify (player embed), file MP3/M4A diretti (player audio), e Amazon Music / Apple Podcasts (card con bottone «Ascolta su…», perché non espongono embed). Incolla l'URL pubblico dell'episodio."}
                    </p>
                  </>
                );
              }

              // ── Slide / Document: upload o URL ──
              if (m.type === "slide" || m.type === "document") {
                return (
                  <>
                    <FileUpload
                      label={m.type === "slide" ? "Diapositive (PDF, PPT, ecc.)" : "Documento"}
                      accept={m.type === "slide" ? ".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" : "*"}
                      url={m.url || ""}
                      filename={m.filename || ""}
                      onChange={(url, filename) => setM({ url, filename })}
                    />
                    <Field label="Titolo (opzionale)">
                      <Input
                        value={m.title || ""}
                        onChange={(v) => setM({ title: v })}
                        placeholder={m.type === "slide" ? "Titolo delle diapositive" : "Nome del documento"}
                      />
                    </Field>
                    <p className="text-[10px] text-neutral-400">
                      Apparirà come card cliccabile a fianco del titolo. Cliccando si apre il file in una nuova scheda.
                    </p>
                  </>
                );
              }

              // ── Gallery: lista di immagini ──
              if (m.type === "gallery") {
                const images = m.images ?? [];
                return (
                  <>
                    <Field label="Titolo galleria (opzionale)">
                      <Input
                        value={m.title || ""}
                        onChange={(v) => setM({ title: v })}
                        placeholder="es: Concerto di Natale 2025"
                      />
                    </Field>
                    <div className="space-y-2">
                      <span className="text-[11px] font-semibold text-neutral-600">Foto ({images.length})</span>
                      {images.map((src, i) => (
                        <div key={i} className="flex items-center gap-2 rounded-lg border border-neutral-200 bg-white p-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={src} alt="" className="w-12 h-12 rounded object-cover border border-neutral-200" />
                          <input
                            type="text"
                            value={src}
                            onChange={(e) => {
                              const next = [...images];
                              next[i] = e.target.value;
                              setM({ images: next });
                            }}
                            className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs focus:border-[#4a90c4] outline-none"
                          />
                          <div className="flex gap-0.5">
                            <button type="button" onClick={() => {
                              if (i === 0) return;
                              const next = [...images];
                              [next[i - 1], next[i]] = [next[i], next[i - 1]];
                              setM({ images: next });
                            }} disabled={i === 0}
                              className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30" title="Sposta su">▲</button>
                            <button type="button" onClick={() => {
                              if (i === images.length - 1) return;
                              const next = [...images];
                              [next[i], next[i + 1]] = [next[i + 1], next[i]];
                              setM({ images: next });
                            }} disabled={i === images.length - 1}
                              className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30" title="Sposta giù">▼</button>
                            <button type="button" onClick={() => {
                              setM({ images: images.filter((_, j) => j !== i) });
                            }}
                              className="p-0.5 text-red-400 hover:text-red-600" title="Rimuovi">✕</button>
                          </div>
                        </div>
                      ))}
                      <GalleryAdder onAdd={(url) => setM({ images: [...images, url] })} />
                    </div>
                    <p className="text-[10px] text-neutral-400">
                      La prima foto sarà l&apos;immagine principale; le altre appariranno come anteprime cliccabili sotto.
                    </p>
                  </>
                );
              }

              // ── Quote: testo + autore ──
              if (m.type === "quote") {
                return (
                  <>
                    <Field label="Testo della citazione">
                      <textarea
                        value={m.quote || ""}
                        onChange={(e) => setM({ quote: e.target.value })}
                        rows={3}
                        className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm focus:border-[#4a90c4] outline-none resize-y"
                        placeholder="La verità è sinfonica"
                      />
                    </Field>
                    <Field label="Autore / fonte">
                      <Input
                        value={m.quoteAuthor || ""}
                        onChange={(v) => setM({ quoteAuthor: v })}
                        placeholder="Hans Urs von Balthasar"
                      />
                    </Field>
                    <p className="text-[10px] text-neutral-400">
                      La citazione apparirà in un riquadro con sfondo sfumato, a fianco del titolo della slide.
                    </p>
                  </>
                );
              }

              return null;
            })()}
          </div>
        </div>
      )}

      {block.props.mode === "automatic" && (
        <>
          <p className="text-xs text-neutral-400 mb-2">
            Il carosello mostrerà automaticamente gli eventi &quot;da non perdere&quot;,
            poi i prossimi eventi, e infine gli approfondimenti raggruppati per categoria.
          </p>
          <Field label="Max eventi">
            <select
              value={block.props.maxEventi ?? 2}
              onChange={(e) => updateProp("maxEventi", Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
          <Field label="Max approfondimenti per categoria">
            <select
              value={block.props.maxApprofondimentiPerCat ?? 3}
              onChange={(e) => updateProp("maxApprofondimentiPerCat", Number(e.target.value))}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
            >
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </Field>
        </>
      )}

      {block.props.mode === "manual" && (
        <>
          <p className="text-xs text-neutral-400 mb-2">
            Seleziona gli eventi e approfondimenti da mostrare nel carosello, nell&apos;ordine desiderato.
          </p>

          {/* Lista elementi selezionati */}
          {items.length > 0 && (
            <div className="mb-3 space-y-1">
              <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
                Elementi selezionati ({items.length})
              </span>
              {items.map((item, i) => (
                <div key={`${item.type}-${item.slug}`} className="flex items-center gap-1.5 bg-neutral-50 rounded-lg border border-neutral-100 px-2 py-1.5">
                  <span className="text-[10px] shrink-0">
                    {item.type === "evento" ? "📅" : item.type === "eventoEsterno" ? "📣" : "📄"}
                  </span>
                  <span className="flex-1 text-xs text-neutral-700 truncate" title={item.label || item.slug}>
                    {item.label || item.slug}
                  </span>
                  <div className="flex gap-0.5 shrink-0">
                    <button type="button" onClick={() => moveItem(i, "up")} disabled={i === 0}
                      className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30" title="Sposta su">
                      ▲
                    </button>
                    <button type="button" onClick={() => moveItem(i, "down")} disabled={i === items.length - 1}
                      className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30" title="Sposta giù">
                      ▼
                    </button>
                    <button type="button" onClick={() => removeItem(i)}
                      className="p-0.5 text-red-400 hover:text-red-600" title="Rimuovi">
                      ✕
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Ricerca */}
          <div className="border-t border-neutral-100 pt-2 mt-2">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1 block">
              Aggiungi elemento
            </span>
            <div className="flex gap-1 mb-1.5">
              <button
                type="button"
                onClick={() => setSearchType("evento")}
                className={`flex-1 py-1 rounded text-[10px] font-medium border ${
                  searchType === "evento"
                    ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                    : "bg-white text-neutral-600 border-neutral-200"
                }`}
              >
                📅 Eventi
              </button>
              <button
                type="button"
                onClick={() => setSearchType("approfondimento")}
                className={`flex-1 py-1 rounded text-[10px] font-medium border ${
                  searchType === "approfondimento"
                    ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                    : "bg-white text-neutral-600 border-neutral-200"
                }`}
              >
                📄 Approfondimenti
              </button>
              <button
                type="button"
                onClick={() => setSearchType("eventoEsterno")}
                className={`flex-1 py-1 rounded text-[10px] font-medium border ${
                  searchType === "eventoEsterno"
                    ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                    : "bg-white text-neutral-600 border-neutral-200"
                }`}
              >
                📣 Segnalati
              </button>
            </div>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Cerca ${searchType === "evento" ? "evento" : searchType === "eventoEsterno" ? "evento segnalato" : "approfondimento"}…`}
              className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-xs focus:border-[#4a90c4] outline-none mb-1"
            />
            {searching && <p className="text-[10px] text-neutral-400">Ricerca…</p>}
            {searchResults.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-0.5">
                {searchResults.map((r) => {
                  const alreadyAdded = items.some((i) => i.type === r.type && i.slug === r.slug);
                  return (
                    <button
                      key={`${r.type}-${r.slug}`}
                      type="button"
                      disabled={alreadyAdded}
                      onClick={() => addItem({ type: r.type, slug: r.slug, label: r.label })}
                      className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors ${
                        alreadyAdded
                          ? "bg-green-50 text-green-600 cursor-default"
                          : "bg-white hover:bg-[#4a90c4]/5 text-neutral-700 border border-neutral-100"
                      }`}
                    >
                      {alreadyAdded ? "✓ " : "+ "}
                      {r.label}
                    </button>
                  );
                })}
              </div>
            )}
            {searchQuery.trim() && !searching && searchResults.length === 0 && (
              <p className="text-[10px] text-neutral-400">Nessun risultato</p>
            )}
          </div>
        </>
      )}
    </>
  );
}

/* ── YouTube Gallery Settings ────────────────────────── */

function YoutubeGallerySettings({ block, onChange }: { block: YoutubeGalleryBlockData; onChange: (b: Block) => void }) {
  const videos = block.props.videos ?? [];

  const updateVideo = (index: number, key: "url" | "title", value: string) => {
    const newVideos = [...videos];
    newVideos[index] = { ...newVideos[index], [key]: value };
    onChange({ ...block, props: { ...block.props, videos: newVideos } } as YoutubeGalleryBlockData);
  };

  const addVideo = () => {
    onChange({ ...block, props: { ...block.props, videos: [...videos, { url: "", title: "" }] } } as YoutubeGalleryBlockData);
  };

  const removeVideo = (index: number) => {
    onChange({ ...block, props: { ...block.props, videos: videos.filter((_, i) => i !== index) } } as YoutubeGalleryBlockData);
  };

  return (
    <>
      <Field label="Titolo sezione">
        <Input
          value={block.props.title}
          onChange={(v) => onChange({ ...block, props: { ...block.props, title: v } } as YoutubeGalleryBlockData)}
        />
      </Field>

      <div className="border-t border-neutral-100 pt-2 mt-2">
        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-2">
          Video ({videos.length})
        </span>
        {videos.map((v, i) => (
          <div key={i} className="mb-3 p-2 bg-neutral-50 rounded-lg border border-neutral-100">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-neutral-400">Video {i + 1}</span>
              {videos.length > 1 && (
                <button type="button" onClick={() => removeVideo(i)} className="text-red-400 hover:text-red-600 text-[10px]">
                  Rimuovi
                </button>
              )}
            </div>
            <Input value={v.url} onChange={(val) => updateVideo(i, "url", val)} placeholder="https://youtube.com/watch?v=..." />
            <div className="h-1.5" />
            <Input value={v.title || ""} onChange={(val) => updateVideo(i, "title", val)} placeholder="Titolo (opzionale)" />
          </div>
        ))}
        <button
          type="button"
          onClick={addVideo}
          className="w-full py-1.5 border border-dashed border-neutral-200 rounded text-xs text-neutral-400 hover:text-[#4a90c4] hover:border-[#4a90c4]"
        >
          + Aggiungi video
        </button>
      </div>

      <div className="border-t border-neutral-100 pt-2 mt-2">
        <Field label="URL canale YouTube">
          <Input
            value={block.props.channelUrl || ""}
            onChange={(v) => onChange({ ...block, props: { ...block.props, channelUrl: v } } as YoutubeGalleryBlockData)}
            placeholder="https://www.youtube.com/@ccpascalre"
          />
        </Field>
        <Field label="Testo link canale">
          <Input
            value={block.props.channelLabel || ""}
            onChange={(v) => onChange({ ...block, props: { ...block.props, channelLabel: v } } as YoutubeGalleryBlockData)}
            placeholder="Guarda tutti i video su YouTube"
          />
        </Field>
      </div>
    </>
  );
}

/* ── Social CTA Settings ─────────────────────────────── */

function SocialCtaSettings({ block, onChange }: { block: SocialCtaBlockData; onChange: (b: Block) => void }) {
  const links = block.props.links ?? [];

  const updateLink = (index: number, key: "type" | "url" | "label", value: string) => {
    const newLinks = [...links];
    newLinks[index] = { ...newLinks[index], [key]: value } as SocialCtaBlockData["props"]["links"][number];
    onChange({ ...block, props: { ...block.props, links: newLinks } } as SocialCtaBlockData);
  };

  const addLink = () => {
    onChange({
      ...block,
      props: {
        ...block.props,
        links: [...links, { type: "link" as const, url: "", label: "Nuovo link" }],
      },
    } as SocialCtaBlockData);
  };

  const removeLink = (index: number) => {
    onChange({ ...block, props: { ...block.props, links: links.filter((_, i) => i !== index) } } as SocialCtaBlockData);
  };

  return (
    <>
      <Field label="Titolo">
        <Input
          value={block.props.title}
          onChange={(v) => onChange({ ...block, props: { ...block.props, title: v } } as SocialCtaBlockData)}
        />
      </Field>
      <Field label="Descrizione">
        <textarea
          value={block.props.description || ""}
          onChange={(e) => onChange({ ...block, props: { ...block.props, description: e.target.value } } as SocialCtaBlockData)}
          rows={2}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm resize-y focus:border-[#4a90c4] outline-none"
        />
      </Field>
      <ColorInput
        label="Gradiente da"
        value={block.props.bgGradientFrom || "#4a90c4"}
        onChange={(v) => onChange({ ...block, props: { ...block.props, bgGradientFrom: v } } as SocialCtaBlockData)}
      />
      <ColorInput
        label="Gradiente a"
        value={block.props.bgGradientTo || "#2a5a8c"}
        onChange={(v) => onChange({ ...block, props: { ...block.props, bgGradientTo: v } } as SocialCtaBlockData)}
      />

      <div className="border-t border-neutral-100 pt-2 mt-2">
        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block mb-2">
          Link ({links.length})
        </span>
        {links.map((l, i) => (
          <div key={i} className="mb-3 p-2 bg-neutral-50 rounded-lg border border-neutral-100">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-neutral-400">Link {i + 1}</span>
              {links.length > 1 && (
                <button type="button" onClick={() => removeLink(i)} className="text-red-400 hover:text-red-600 text-[10px]">
                  Rimuovi
                </button>
              )}
            </div>
            <select
              value={l.type}
              onChange={(e) => updateLink(i, "type", e.target.value)}
              className="w-full rounded border border-neutral-200 px-2 py-1 text-xs mb-1.5"
            >
              <option value="facebook">📘 Facebook</option>
              <option value="youtube">📺 YouTube</option>
              <option value="email">✉️ Email</option>
              <option value="link">🔗 Link generico</option>
            </select>
            <Input value={l.url} onChange={(val) => updateLink(i, "url", val)} placeholder="URL" />
            <div className="h-1.5" />
            <Input value={l.label} onChange={(val) => updateLink(i, "label", val)} placeholder="Etichetta" />
          </div>
        ))}
        <button
          type="button"
          onClick={addLink}
          className="w-full py-1.5 border border-dashed border-neutral-200 rounded text-xs text-neutral-400 hover:text-[#4a90c4] hover:border-[#4a90c4]"
        >
          + Aggiungi link
        </button>
      </div>
    </>
  );
}

/* ── Media Strip Settings ──────────────────────────── */

function MediaStripSettings({ block, onChange }: { block: MediaStripBlockData; onChange: (b: Block) => void }) {
  const updateProp = <K extends keyof MediaStripBlockData["props"]>(key: K, value: MediaStripBlockData["props"][K]) => {
    onChange({ ...block, props: { ...block.props, [key]: value } } as Block);
  };

  const items = block.props.items ?? [];
  const updateItem = (idx: number, patch: Partial<MediaStripItem>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    updateProp("items", next);
  };
  const addItem = () => updateProp("items", [...items, { type: "photo", url: "" }]);
  const removeItem = (idx: number) => updateProp("items", items.filter((_, i) => i !== idx));
  const moveItem = (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= items.length) return;
    const next = [...items];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    updateProp("items", next);
  };

  return (
    <>
      <Field label="Titolo (opzionale)">
        <Input value={block.props.title ?? ""} onChange={(v) => updateProp("title", v)} placeholder="es: Momenti del convegno" />
      </Field>
      <Field label="Sottotitolo / occhiello (opzionale)">
        <Input value={block.props.subtitle ?? ""} onChange={(v) => updateProp("subtitle", v)} placeholder="es: Galleria dell'evento" />
      </Field>

      <Field label="Layout">
        <select
          value={block.props.layout ?? "strip"}
          onChange={(e) => updateProp("layout", e.target.value as "strip" | "grid" | "carousel")}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        >
          <option value="strip">📏 Strip (scroll orizzontale)</option>
          <option value="grid">🔲 Grid (griglia)</option>
          <option value="carousel">🎠 Carosello</option>
        </select>
      </Field>

      {block.props.layout === "grid" && (
        <Field label="Colonne">
          <select
            value={block.props.columns ?? 3}
            onChange={(e) => updateProp("columns", Number(e.target.value) as 2 | 3 | 4)}
            className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
          >
            <option value={2}>2 colonne</option>
            <option value={3}>3 colonne</option>
            <option value={4}>4 colonne</option>
          </select>
        </Field>
      )}

      <ColorInput label="Colore sfondo fascia (opzionale)" value={block.props.bgColor ?? ""} onChange={(v) => updateProp("bgColor", v)} />

      <div className="border-t border-neutral-200 pt-3 mt-2">
        <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider block mb-2">
          Elementi della fascia ({items.length})
        </span>

        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 space-y-2">
              <div className="flex items-center gap-2">
                <select
                  value={item.type}
                  onChange={(e) => updateItem(idx, { type: e.target.value as MediaStripItem["type"], url: "", images: [] })}
                  className="flex-1 rounded border border-neutral-200 px-2 py-1 text-xs bg-white"
                >
                  <option value="video">🎬 Video</option>
                  <option value="photo">🖼 Foto</option>
                  <option value="gallery">🗂 Gallery</option>
                  <option value="audio">🎙️ Audio</option>
                </select>
                <div className="flex gap-0.5">
                  <button type="button" onClick={() => moveItem(idx, "up")} disabled={idx === 0}
                    className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs" title="Su">▲</button>
                  <button type="button" onClick={() => moveItem(idx, "down")} disabled={idx === items.length - 1}
                    className="p-1 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs" title="Giù">▼</button>
                  <button type="button" onClick={() => removeItem(idx)}
                    className="p-1 text-red-400 hover:text-red-600 text-xs" title="Rimuovi">✕</button>
                </div>
              </div>

              {/* Video / Audio: URL */}
              {(item.type === "video" || item.type === "audio") && (
                <input
                  type="text"
                  value={item.url ?? ""}
                  onChange={(e) => updateItem(idx, { url: e.target.value })}
                  placeholder={item.type === "video" ? "https://youtube.com/watch?v=..." : "https://open.spotify.com/... o URL .mp3"}
                  className="w-full rounded border border-neutral-200 px-2 py-1 text-xs"
                />
              )}

              {/* Photo: upload o URL */}
              {item.type === "photo" && (
                <FileUpload
                  label="Foto"
                  accept="image/*"
                  url={item.url ?? ""}
                  filename={""}
                  onChange={(url) => updateItem(idx, { url })}
                />
              )}

              {/* Gallery: lista immagini */}
              {item.type === "gallery" && (
                <div className="space-y-1.5">
                  {(item.images ?? []).map((src, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={src} alt="" className="w-8 h-8 rounded object-cover border border-neutral-200" />
                      <input
                        type="text"
                        value={src}
                        onChange={(e) => {
                          const next = [...(item.images ?? [])];
                          next[i] = e.target.value;
                          updateItem(idx, { images: next });
                        }}
                        className="flex-1 rounded border border-neutral-200 px-2 py-0.5 text-[11px]"
                      />
                      <button type="button" onClick={() => {
                        updateItem(idx, { images: (item.images ?? []).filter((_, j) => j !== i) });
                      }} className="p-0.5 text-red-400 hover:text-red-600 text-xs">✕</button>
                    </div>
                  ))}
                  <GalleryAdder onAdd={(url) => updateItem(idx, { images: [...(item.images ?? []), url] })} />
                </div>
              )}

              <input
                type="text"
                value={item.title ?? ""}
                onChange={(e) => updateItem(idx, { title: e.target.value })}
                placeholder="Titolo (opzionale)"
                className="w-full rounded border border-neutral-200 px-2 py-1 text-xs"
              />
              <input
                type="text"
                value={item.caption ?? ""}
                onChange={(e) => updateItem(idx, { caption: e.target.value })}
                placeholder="Didascalia (opzionale)"
                className="w-full rounded border border-neutral-200 px-2 py-1 text-xs"
              />
              {item.type === "photo" && (
                <input
                  type="text"
                  value={item.href ?? ""}
                  onChange={(e) => updateItem(idx, { href: e.target.value })}
                  placeholder="Link opzionale (cliccando apre…)"
                  className="w-full rounded border border-neutral-200 px-2 py-1 text-[11px]"
                />
              )}
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={addItem}
          className="mt-2 w-full py-1.5 border border-dashed border-neutral-300 rounded text-xs text-neutral-500 hover:text-[#4a90c4] hover:border-[#4a90c4]"
        >
          + Aggiungi elemento
        </button>
      </div>
    </>
  );
}

/* ── Image / Video / Audio / Quote Gallery Settings ───── */

type GalleryLayout = "grid" | "carousel" | "strip" | "slideshow";

function SlideshowFields({
  intervalMs,
  autoPlay,
  defaultInterval,
  defaultAutoPlay,
  onChangeInterval,
  onChangeAutoPlay,
}: {
  intervalMs: number | undefined;
  autoPlay: boolean | undefined;
  defaultInterval: number;
  defaultAutoPlay: boolean;
  onChangeInterval: (ms: number) => void;
  onChangeAutoPlay: (v: boolean) => void;
}) {
  return (
    <div className="border border-sky-200 bg-sky-50/40 rounded-lg p-3 space-y-2">
      <span className="text-[10px] font-bold text-sky-700 uppercase tracking-wider block">
        ⏱ Opzioni slideshow
      </span>
      <Toggle
        label="Autoplay (pausa al hover)"
        value={autoPlay ?? defaultAutoPlay}
        onChange={onChangeAutoPlay}
      />
      <Field label={`Intervallo tra le slide (ms) — default ${defaultInterval}`}>
        <input
          type="number"
          min={1500}
          step={500}
          value={intervalMs ?? defaultInterval}
          onChange={(e) => onChangeInterval(Math.max(1500, Number(e.target.value) || defaultInterval))}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        />
      </Field>
      <p className="text-[10px] text-neutral-500">
        Minimo 1500 ms. L&apos;utente può mettere in pausa con il pulsante o passando il mouse sopra.
      </p>
    </div>
  );
}

function LayoutSelect<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
}) {
  return (
    <Field label="Layout">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function ColumnsSelect({
  value,
  onChange,
  max = 4,
}: {
  value: number;
  onChange: (v: number) => void;
  max?: 3 | 4;
}) {
  const opts = max === 3 ? [2, 3] : [2, 3, 4];
  return (
    <Field label="Colonne">
      <div className="flex gap-1">
        {opts.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onChange(n)}
            className={`flex-1 py-1.5 rounded text-xs font-medium border ${
              value === n
                ? "bg-[#1a3a5c] text-white border-[#1a3a5c]"
                : "bg-white text-neutral-600 border-neutral-200"
            }`}
          >
            {n}
          </button>
        ))}
      </div>
    </Field>
  );
}

function ImageGallerySettings({
  block,
  onChange,
}: {
  block: ImageGalleryBlockData;
  onChange: (b: Block) => void;
}) {
  const set = <K extends keyof ImageGalleryBlockData["props"]>(
    key: K,
    value: ImageGalleryBlockData["props"][K],
  ) => onChange({ ...block, props: { ...block.props, [key]: value } } as Block);

  const items = block.props.items ?? [];
  const updateItem = (idx: number, patch: Partial<ImageGalleryBlockData["props"]["items"][number]>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    set("items", next);
  };
  const removeItem = (idx: number) => set("items", items.filter((_, i) => i !== idx));
  const moveItem = (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= items.length) return;
    const next = [...items];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    set("items", next);
  };

  return (
    <>
      <Field label="Titolo (opzionale)">
        <Input value={block.props.title ?? ""} onChange={(v) => set("title", v)} />
      </Field>
      <Field label="Sottotitolo (opzionale)">
        <Input value={block.props.subtitle ?? ""} onChange={(v) => set("subtitle", v)} />
      </Field>
      <LayoutSelect<GalleryLayout>
        value={block.props.layout ?? "grid"}
        onChange={(v) => set("layout", v)}
        options={[
          { value: "grid", label: "🔲 Griglia" },
          { value: "carousel", label: "🎠 Carosello" },
          { value: "strip", label: "📏 Strip orizzontale" },
          { value: "slideshow", label: "🎞 Slideshow (autoplay)" },
        ]}
      />
      {(block.props.layout ?? "grid") === "grid" && (
        <ColumnsSelect
          value={block.props.columns ?? 3}
          onChange={(n) => set("columns", n as 2 | 3 | 4)}
        />
      )}
      {block.props.layout === "slideshow" && (
        <SlideshowFields
          intervalMs={block.props.slideshowIntervalMs}
          autoPlay={block.props.slideshowAutoPlay}
          defaultInterval={4000}
          defaultAutoPlay={true}
          onChangeInterval={(ms) => set("slideshowIntervalMs", ms)}
          onChangeAutoPlay={(v) => set("slideshowAutoPlay", v)}
        />
      )}
      <ColorInput
        label="Sfondo fascia (opzionale)"
        value={block.props.bgColor ?? ""}
        onChange={(v) => set("bgColor", v)}
      />

      <div className="border-t border-neutral-200 pt-3 mt-2">
        <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider block mb-2">
          Immagini ({items.length})
        </span>
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-neutral-400 flex-1">Immagine {idx + 1}</span>
                <button type="button" onClick={() => moveItem(idx, "up")} disabled={idx === 0} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▲</button>
                <button type="button" onClick={() => moveItem(idx, "down")} disabled={idx === items.length - 1} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▼</button>
                <button type="button" onClick={() => removeItem(idx)} className="p-0.5 text-red-400 hover:text-red-600 text-xs">✕</button>
              </div>
              <ImageUpload
                label=""
                value={item.url}
                onChange={(url) => updateItem(idx, { url })}
              />
              <input type="text" value={item.alt ?? ""} onChange={(e) => updateItem(idx, { alt: e.target.value })} placeholder="Alt (accessibilità)" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.caption ?? ""} onChange={(e) => updateItem(idx, { caption: e.target.value })} placeholder="Didascalia" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.href ?? ""} onChange={(e) => updateItem(idx, { href: e.target.value })} placeholder="Link opzionale (apre cliccando)" className="w-full rounded border border-neutral-200 px-2 py-1 text-[11px]" />
            </div>
          ))}
        </div>
        <GalleryAdder onAdd={(url) => set("items", [...items, { url }])} />
      </div>
    </>
  );
}

function VideoGallerySettings({
  block,
  onChange,
}: {
  block: VideoGalleryBlockData;
  onChange: (b: Block) => void;
}) {
  const set = <K extends keyof VideoGalleryBlockData["props"]>(
    key: K,
    value: VideoGalleryBlockData["props"][K],
  ) => onChange({ ...block, props: { ...block.props, [key]: value } } as Block);

  const items = block.props.items ?? [];
  const updateItem = (idx: number, patch: Partial<VideoGalleryBlockData["props"]["items"][number]>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    set("items", next);
  };
  const removeItem = (idx: number) => set("items", items.filter((_, i) => i !== idx));
  const moveItem = (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= items.length) return;
    const next = [...items];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    set("items", next);
  };

  return (
    <>
      <Field label="Titolo (opzionale)">
        <Input value={block.props.title ?? ""} onChange={(v) => set("title", v)} />
      </Field>
      <Field label="Sottotitolo (opzionale)">
        <Input value={block.props.subtitle ?? ""} onChange={(v) => set("subtitle", v)} />
      </Field>
      <LayoutSelect<GalleryLayout>
        value={block.props.layout ?? "grid"}
        onChange={(v) => set("layout", v)}
        options={[
          { value: "grid", label: "🔲 Griglia" },
          { value: "carousel", label: "🎠 Carosello" },
          { value: "strip", label: "📏 Strip orizzontale" },
          { value: "slideshow", label: "🎞 Slideshow (autoplay)" },
        ]}
      />
      {(block.props.layout ?? "grid") === "grid" && (
        <ColumnsSelect
          value={block.props.columns ?? 2}
          onChange={(n) => set("columns", n as 2 | 3 | 4)}
        />
      )}
      {block.props.layout === "slideshow" && (
        <SlideshowFields
          intervalMs={block.props.slideshowIntervalMs}
          autoPlay={block.props.slideshowAutoPlay}
          defaultInterval={6000}
          defaultAutoPlay={false}
          onChangeInterval={(ms) => set("slideshowIntervalMs", ms)}
          onChangeAutoPlay={(v) => set("slideshowAutoPlay", v)}
        />
      )}
      <ColorInput
        label="Sfondo fascia (opzionale)"
        value={block.props.bgColor ?? ""}
        onChange={(v) => set("bgColor", v)}
      />

      <div className="border-t border-neutral-200 pt-3 mt-2">
        <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider block mb-2">
          Video ({items.length})
        </span>
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-neutral-400 flex-1">Video {idx + 1}</span>
                <button type="button" onClick={() => moveItem(idx, "up")} disabled={idx === 0} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▲</button>
                <button type="button" onClick={() => moveItem(idx, "down")} disabled={idx === items.length - 1} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▼</button>
                <button type="button" onClick={() => removeItem(idx)} className="p-0.5 text-red-400 hover:text-red-600 text-xs">✕</button>
              </div>
              <input type="text" value={item.url ?? ""} onChange={(e) => updateItem(idx, { url: e.target.value })} placeholder="https://youtube.com/watch?v=… o URL video diretto" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.title ?? ""} onChange={(e) => updateItem(idx, { title: e.target.value })} placeholder="Titolo (opzionale)" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.caption ?? ""} onChange={(e) => updateItem(idx, { caption: e.target.value })} placeholder="Didascalia" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => set("items", [...items, { url: "" }])}
          className="mt-2 w-full py-1.5 border border-dashed border-neutral-300 rounded text-xs text-neutral-500 hover:text-[#4a90c4] hover:border-[#4a90c4]"
        >+ Aggiungi video (YouTube / URL manuale)</button>
        <MediaMultiAdder
          onAdd={(url) => set("items", [...items, { url }])}
          accept="video/*"
          uploadLabel="Carica video"
          urlPlaceholder="o incolla URL video e premi +"
          dropLabel="Trascina qui i video (anche più file)"
        />
      </div>
    </>
  );
}

function AudioGallerySettings({
  block,
  onChange,
}: {
  block: AudioGalleryBlockData;
  onChange: (b: Block) => void;
}) {
  const set = <K extends AudioGallerySettingsPropsKey>(
    key: K,
    value: AudioGalleryBlockData["props"][K],
  ) => onChange({ ...block, props: { ...block.props, [key]: value } } as Block);

  const items = block.props.items ?? [];
  const updateItem = (idx: number, patch: Partial<AudioGalleryBlockData["props"]["items"][number]>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    set("items", next);
  };
  const removeItem = (idx: number) => set("items", items.filter((_, i) => i !== idx));
  const moveItem = (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= items.length) return;
    const next = [...items];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    set("items", next);
  };

  return (
    <>
      <Field label="Titolo (opzionale)">
        <Input value={block.props.title ?? ""} onChange={(v) => set("title", v)} />
      </Field>
      <Field label="Sottotitolo (opzionale)">
        <Input value={block.props.subtitle ?? ""} onChange={(v) => set("subtitle", v)} />
      </Field>
      <Field label="Layout">
        <select
          value={block.props.layout ?? "list"}
          onChange={(e) => set("layout", e.target.value as "grid" | "list")}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        >
          <option value="list">📋 Lista (uno sotto l&apos;altro)</option>
          <option value="grid">🔲 Griglia</option>
        </select>
      </Field>
      {(block.props.layout ?? "list") === "grid" && (
        <ColumnsSelect
          value={block.props.columns ?? 2}
          onChange={(n) => set("columns", n as 2 | 3)}
          max={3}
        />
      )}
      <ColorInput
        label="Sfondo fascia (opzionale)"
        value={block.props.bgColor ?? ""}
        onChange={(v) => set("bgColor", v)}
      />

      <div className="border-t border-neutral-200 pt-3 mt-2">
        <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider block mb-2">
          Audio ({items.length})
        </span>
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-neutral-400 flex-1">Audio {idx + 1}</span>
                <button type="button" onClick={() => moveItem(idx, "up")} disabled={idx === 0} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▲</button>
                <button type="button" onClick={() => moveItem(idx, "down")} disabled={idx === items.length - 1} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▼</button>
                <button type="button" onClick={() => removeItem(idx)} className="p-0.5 text-red-400 hover:text-red-600 text-xs">✕</button>
              </div>
              <input type="text" value={item.url ?? ""} onChange={(e) => updateItem(idx, { url: e.target.value })} placeholder="https://open.spotify.com/… o URL .mp3" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.title ?? ""} onChange={(e) => updateItem(idx, { title: e.target.value })} placeholder="Titolo (opzionale)" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.caption ?? ""} onChange={(e) => updateItem(idx, { caption: e.target.value })} placeholder="Didascalia" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => set("items", [...items, { url: "" }])}
          className="mt-2 w-full py-1.5 border border-dashed border-neutral-300 rounded text-xs text-neutral-500 hover:text-[#4a90c4] hover:border-[#4a90c4]"
        >+ Aggiungi audio (Spotify / URL manuale)</button>
        <MediaMultiAdder
          onAdd={(url) => set("items", [...items, { url }])}
          accept="audio/*"
          uploadLabel="Carica audio"
          urlPlaceholder="o incolla URL audio e premi +"
          dropLabel="Trascina qui i file audio (anche più file)"
        />
      </div>
    </>
  );
}
// Helper per vincolare la key del generic set() in AudioGallerySettings
type AudioGallerySettingsPropsKey = keyof AudioGalleryBlockData["props"];

function QuoteGallerySettings({
  block,
  onChange,
}: {
  block: QuoteGalleryBlockData;
  onChange: (b: Block) => void;
}) {
  const set = <K extends keyof QuoteGalleryBlockData["props"]>(
    key: K,
    value: QuoteGalleryBlockData["props"][K],
  ) => onChange({ ...block, props: { ...block.props, [key]: value } } as Block);

  const items = block.props.items ?? [];
  const updateItem = (idx: number, patch: Partial<QuoteGalleryBlockData["props"]["items"][number]>) => {
    const next = [...items];
    next[idx] = { ...next[idx], ...patch };
    set("items", next);
  };
  const removeItem = (idx: number) => set("items", items.filter((_, i) => i !== idx));
  const moveItem = (idx: number, dir: "up" | "down") => {
    const ni = dir === "up" ? idx - 1 : idx + 1;
    if (ni < 0 || ni >= items.length) return;
    const next = [...items];
    [next[idx], next[ni]] = [next[ni], next[idx]];
    set("items", next);
  };

  return (
    <>
      <Field label="Titolo (opzionale)">
        <Input value={block.props.title ?? ""} onChange={(v) => set("title", v)} />
      </Field>
      <Field label="Sottotitolo (opzionale)">
        <Input value={block.props.subtitle ?? ""} onChange={(v) => set("subtitle", v)} />
      </Field>
      <Field label="Layout">
        <select
          value={block.props.layout ?? "grid"}
          onChange={(e) => set("layout", e.target.value as "grid" | "carousel" | "single" | "slideshow")}
          className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
        >
          <option value="grid">🔲 Griglia</option>
          <option value="carousel">🎠 Carosello</option>
          <option value="single">📌 Singola (prima)</option>
          <option value="slideshow">🎞 Slideshow (autoplay)</option>
        </select>
      </Field>
      {(block.props.layout ?? "grid") === "grid" && (
        <ColumnsSelect
          value={block.props.columns ?? 2}
          onChange={(n) => set("columns", n as 2 | 3)}
          max={3}
        />
      )}
      {block.props.layout === "slideshow" && (
        <SlideshowFields
          intervalMs={block.props.slideshowIntervalMs}
          autoPlay={block.props.slideshowAutoPlay}
          defaultInterval={6000}
          defaultAutoPlay={true}
          onChangeInterval={(ms) => set("slideshowIntervalMs", ms)}
          onChangeAutoPlay={(v) => set("slideshowAutoPlay", v)}
        />
      )}
      <ColorInput
        label="Sfondo fascia (opzionale)"
        value={block.props.bgColor ?? ""}
        onChange={(v) => set("bgColor", v)}
      />

      <div className="border-t border-neutral-200 pt-3 mt-2">
        <span className="text-[11px] font-bold text-neutral-600 uppercase tracking-wider block mb-2">
          Citazioni ({items.length})
        </span>
        <div className="space-y-2">
          {items.map((item, idx) => (
            <div key={idx} className="rounded-lg border border-neutral-200 bg-neutral-50 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-neutral-400 flex-1">Citazione {idx + 1}</span>
                <button type="button" onClick={() => moveItem(idx, "up")} disabled={idx === 0} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▲</button>
                <button type="button" onClick={() => moveItem(idx, "down")} disabled={idx === items.length - 1} className="p-0.5 text-neutral-400 hover:text-neutral-600 disabled:opacity-30 text-xs">▼</button>
                <button type="button" onClick={() => removeItem(idx)} className="p-0.5 text-red-400 hover:text-red-600 text-xs">✕</button>
              </div>
              <textarea
                value={item.text}
                onChange={(e) => updateItem(idx, { text: e.target.value })}
                rows={3}
                className="w-full rounded border border-neutral-200 px-2 py-1 text-xs resize-y"
                placeholder="Testo della citazione"
              />
              <input type="text" value={item.author ?? ""} onChange={(e) => updateItem(idx, { author: e.target.value })} placeholder="Autore" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
              <input type="text" value={item.source ?? ""} onChange={(e) => updateItem(idx, { source: e.target.value })} placeholder="Fonte / opera (opzionale)" className="w-full rounded border border-neutral-200 px-2 py-1 text-xs" />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => set("items", [...items, { text: "", author: "" }])}
          className="mt-2 w-full py-1.5 border border-dashed border-neutral-300 rounded text-xs text-neutral-500 hover:text-[#4a90c4] hover:border-[#4a90c4]"
        >+ Aggiungi citazione</button>
      </div>
    </>
  );
}

/* ── Home Block Ref Settings ─────────────────────────── */

function HomeBlockRefSettings({
  block,
  onChange,
}: {
  block: HomeBlockRefBlockData;
  onChange: (b: Block) => void;
}) {
  const [blocks, setBlocks] = useState<HomeBlockDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    api.homeBlocks
      .adminList()
      .then((list) => setBlocks(list))
      .catch((e) => setError(e instanceof Error ? e.message : "Errore"))
      .finally(() => setLoading(false));
  }, []);

  const set = <K extends keyof HomeBlockRefBlockData["props"]>(
    key: K,
    value: HomeBlockRefBlockData["props"][K],
  ) => onChange({ ...block, props: { ...block.props, [key]: value } } as Block);
  void set; // mantieni helper disponibile per estensioni future

  return (
    <>
      <p className="text-xs text-neutral-400 mb-2">
        Riutilizza un blocco gallery gestito centralmente in{" "}
        <a href="/admin/home-blocks" className="text-[#4a90c4] hover:underline" target="_blank" rel="noopener noreferrer">/admin/home-blocks</a>.
      </p>
      <Field label="Home block">
        {loading && <p className="text-xs text-neutral-400">Caricamento…</p>}
        {error && <p className="text-xs text-red-500">{error}</p>}
        {!loading && !error && (
          <select
            value={block.props.homeBlockId ?? ""}
            onChange={(e) => {
              const id = e.target.value ? Number(e.target.value) : undefined;
              const label = blocks.find((b) => b.id === id)?.title ?? undefined;
              onChange({ ...block, props: { ...block.props, homeBlockId: id, label } } as Block);
            }}
            className="w-full rounded border border-neutral-200 px-2.5 py-1.5 text-sm"
          >
            <option value="">— Seleziona —</option>
            {blocks.map((b) => (
              <option key={b.id} value={b.id}>
                {b.enabled ? "" : "⚠ "}
                [{b.type.replace("_GALLERY", "")}] {b.title || `#${b.id}`} ({b.items.length} item)
              </option>
            ))}
          </select>
        )}
      </Field>
      {block.props.homeBlockId && (
        <p className="text-[10px] text-neutral-400">
          ID #{block.props.homeBlockId}. I dati vengono caricati dal backend al render (solo se il blocco è abilitato).
        </p>
      )}
    </>
  );
}
