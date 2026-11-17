"use client";

import { useEditor, EditorContent, ReactNodeViewRenderer, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Youtube from "@tiptap/extension-youtube";
import Placeholder from "@tiptap/extension-placeholder";
import Color from "@tiptap/extension-color";
import { TextStyle } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Underline from "@tiptap/extension-underline";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import ResizableImageNodeView from "./ResizableImageNodeView";

interface TipTapEditorProps {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

/* ── Toolbar button ────────────────────────────────────────── */
function Btn({
  active,
  disabled,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      // Padding piu' generoso su mobile per touch target >=40px (cfr.
      // AUDIT_MOBILE_ADMIN.md fix #2): p-2.5 su mobile, p-1.5 su desktop
      // dove l'utente usa il mouse e la densita' della toolbar conta di piu'.
      className={`p-2.5 sm:p-1.5 rounded text-sm transition-colors ${
        active
          ? "bg-[#1a3a5c] text-white"
          : "text-neutral-600 hover:bg-neutral-200"
      } ${disabled ? "opacity-30 cursor-not-allowed" : "cursor-pointer"}`}
    >
      {children}
    </button>
  );
}

/* ── Upload helper ─────────────────────────────────────────── */
async function uploadAndGetUrl(file: File) {
  const media = await api.media.upload(file);
  const url = media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`;
  return { url, media };
}

function mimeCategory(mime: string): "image" | "video" | "audio" | "pdf" | "file" {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/pdf") return "pdf";
  return "file";
}

function insertMediaIntoEditor(
  editor: NonNullable<ReturnType<typeof useEditor>>,
  url: string,
  fileName: string,
  cat: ReturnType<typeof mimeCategory>,
) {
  if (cat === "image") {
    editor.chain().focus().setImage({ src: url, alt: fileName }).run();
  } else if (cat === "video") {
    editor.chain().focus().insertContent(
      `<figure class="media-embed"><video controls src="${url}" style="max-width:100%"></video><figcaption>${fileName}</figcaption></figure>`,
    ).run();
  } else if (cat === "audio") {
    editor.chain().focus().insertContent(
      `<figure class="media-embed"><audio controls src="${url}"></audio><figcaption>${fileName}</figcaption></figure>`,
    ).run();
  } else {
    const icon = cat === "pdf" ? "📄" : "📎";
    editor.chain().focus().insertContent(
      `<p><a href="${url}" target="_blank" rel="noopener">${icon} ${fileName}</a></p>`,
    ).run();
  }
}

/* ── Toolbar ───────────────────────────────────────────────── */
function Toolbar({
  editor,
  onUploadStart,
  onUploadEnd,
}: {
  editor: Editor | null;
  onUploadStart: () => void;
  onUploadEnd: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showTextColor, setShowTextColor] = useState(false);
  const [showHighlight, setShowHighlight] = useState(false);
  const [showTableMenu, setShowTableMenu] = useState(false);

  const setLink = useCallback(() => {
    if (!editor) return;
    const previousUrl = editor.getAttributes("link").href;
    const url = window.prompt("URL del link:", previousUrl);
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  }, [editor]);

  const addImageUrl = useCallback(() => {
    if (!editor) return;
    const url = window.prompt("URL dell'immagine:");
    if (url) editor.chain().focus().setImage({ src: url }).run();
  }, [editor]);

  const addYoutube = useCallback(() => {
    if (!editor) return;
    const url = window.prompt("URL video YouTube:");
    if (url) editor.chain().focus().setYoutubeVideo({ src: url }).run();
  }, [editor]);

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!editor || !e.target.files?.length) return;
      onUploadStart();
      try {
        for (const file of Array.from(e.target.files)) {
          const { url } = await uploadAndGetUrl(file);
          insertMediaIntoEditor(editor, url, file.name, mimeCategory(file.type));
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : "Errore durante l'upload");
      } finally {
        onUploadEnd();
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    [editor, onUploadStart, onUploadEnd],
  );

  if (!editor) return null;

  const TEXT_COLORS = [
    { color: "#000000", label: "Nero" },
    { color: "#1a3a5c", label: "Blu scuro" },
    { color: "#4a90c4", label: "Blu" },
    { color: "#ffffff", label: "Bianco" },
    { color: "#dc2626", label: "Rosso" },
    { color: "#16a34a", label: "Verde" },
    { color: "#ca8a04", label: "Oro" },
    { color: "#7c3aed", label: "Viola" },
    { color: "#6b7280", label: "Grigio" },
  ];

  const HIGHLIGHT_COLORS = [
    { color: "#fef08a", label: "Giallo" },
    { color: "#bbf7d0", label: "Verde" },
    { color: "#bfdbfe", label: "Blu" },
    { color: "#fecaca", label: "Rosso" },
    { color: "#e9d5ff", label: "Viola" },
    { color: "#fed7aa", label: "Arancio" },
  ];

  const currentTextColor = editor.getAttributes("textStyle").color || "";

  return (
    <div className="flex flex-wrap items-center gap-0.5 border-b border-neutral-200 px-2 py-1.5 bg-neutral-50 rounded-t-lg relative">
      <Btn active={editor.isActive("bold")} onClick={() => editor.chain().focus().toggleBold().run()} title="Grassetto">
        <strong>B</strong>
      </Btn>
      <Btn active={editor.isActive("italic")} onClick={() => editor.chain().focus().toggleItalic().run()} title="Corsivo">
        <em>I</em>
      </Btn>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      <Btn active={editor.isActive("heading", { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()} title="Titolo H2">
        H2
      </Btn>
      <Btn active={editor.isActive("heading", { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()} title="Titolo H3">
        H3
      </Btn>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      <Btn active={editor.isActive("bulletList")} onClick={() => editor.chain().focus().toggleBulletList().run()} title="Lista puntata">
        • Lista
      </Btn>
      <Btn active={editor.isActive("orderedList")} onClick={() => editor.chain().focus().toggleOrderedList().run()} title="Lista numerata">
        1. Lista
      </Btn>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      <Btn active={editor.isActive("blockquote")} onClick={() => editor.chain().focus().toggleBlockquote().run()} title="Citazione">
        &ldquo;&rdquo;
      </Btn>
      <Btn active={editor.isActive("link")} onClick={setLink} title="Link">
        🔗
      </Btn>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      {/* ── Text Color Picker ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => { setShowTextColor(!showTextColor); setShowHighlight(false); }}
          title="Colore testo"
          className={`p-1.5 rounded text-sm transition-colors ${showTextColor ? "bg-[#1a3a5c] text-white" : "text-neutral-600 hover:bg-neutral-200"} cursor-pointer`}
        >
          <span className="flex flex-col items-center leading-none">
            <span className="text-xs font-bold">A</span>
            <span className="w-4 h-1 rounded-sm mt-0.5" style={{ backgroundColor: currentTextColor || "#000000" }} />
          </span>
        </button>
        {showTextColor && (
          <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-xl p-2 z-50 w-[180px]">
            <div className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">Colore testo</div>
            <div className="grid grid-cols-5 gap-1 mb-2">
              {TEXT_COLORS.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  onClick={() => { editor.chain().focus().setColor(c.color).run(); setShowTextColor(false); }}
                  title={c.label}
                  className="w-7 h-7 rounded border border-neutral-200 hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.color }}
                />
              ))}
              {/* Custom color */}
              <label title="Colore personalizzato" className="w-7 h-7 rounded border border-dashed border-neutral-300 flex items-center justify-center text-neutral-400 hover:border-[#4a90c4] hover:text-[#4a90c4] cursor-pointer transition-colors">
                <span className="text-xs">+</span>
                <input
                  type="color"
                  className="sr-only"
                  value={currentTextColor || "#000000"}
                  onChange={(e) => { editor.chain().focus().setColor(e.target.value).run(); }}
                />
              </label>
            </div>
            <button
              type="button"
              onClick={() => { editor.chain().focus().unsetColor().run(); setShowTextColor(false); }}
              className="w-full text-[10px] text-neutral-500 hover:text-neutral-700 py-1 border-t border-neutral-100"
            >
              ✕ Rimuovi colore
            </button>
          </div>
        )}
      </div>

      {/* ── Highlight Color Picker ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => { setShowHighlight(!showHighlight); setShowTextColor(false); }}
          title="Evidenzia testo"
          className={`p-1.5 rounded text-sm transition-colors ${showHighlight ? "bg-[#1a3a5c] text-white" : "text-neutral-600 hover:bg-neutral-200"} cursor-pointer`}
        >
          <span className="flex flex-col items-center leading-none">
            <span className="text-xs">🖍️</span>
          </span>
        </button>
        {showHighlight && (
          <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-xl p-2 z-50 w-[160px]">
            <div className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">Evidenziatore</div>
            <div className="grid grid-cols-4 gap-1 mb-2">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.color}
                  type="button"
                  onClick={() => { editor.chain().focus().toggleHighlight({ color: c.color }).run(); setShowHighlight(false); }}
                  title={c.label}
                  className="w-7 h-7 rounded border border-neutral-200 hover:scale-110 transition-transform"
                  style={{ backgroundColor: c.color }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => { editor.chain().focus().unsetHighlight().run(); setShowHighlight(false); }}
              className="w-full text-[10px] text-neutral-500 hover:text-neutral-700 py-1 border-t border-neutral-100"
            >
              ✕ Rimuovi evidenziazione
            </button>
          </div>
        )}
      </div>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      {/* ── Text Alignment ── */}
      <Btn active={editor.isActive({ textAlign: "left" })} onClick={() => editor.chain().focus().setTextAlign("left").run()} title="Allinea a sinistra">
        ☰
      </Btn>
      <Btn active={editor.isActive({ textAlign: "center" })} onClick={() => editor.chain().focus().setTextAlign("center").run()} title="Centra">
        ≡
      </Btn>
      <Btn active={editor.isActive({ textAlign: "right" })} onClick={() => editor.chain().focus().setTextAlign("right").run()} title="Allinea a destra">
        ⫍
      </Btn>
      <Btn active={editor.isActive({ textAlign: "justify" })} onClick={() => editor.chain().focus().setTextAlign("justify").run()} title="Giustifica">
        ☰
      </Btn>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      {/* ── Table menu ── */}
      <div className="relative">
        <button
          type="button"
          onClick={() => { setShowTableMenu(!showTableMenu); setShowTextColor(false); setShowHighlight(false); }}
          title="Tabella"
          className={`p-1.5 rounded text-sm transition-colors ${showTableMenu ? "bg-[#1a3a5c] text-white" : "text-neutral-600 hover:bg-neutral-200"} cursor-pointer`}
        >
          <span className="text-xs">▦</span>
        </button>
        {showTableMenu && (
          <div className="absolute top-full left-0 mt-1 bg-white border border-neutral-200 rounded-lg shadow-xl p-2 z-50 w-[180px]">
            <div className="text-[10px] font-semibold text-neutral-400 uppercase tracking-wider mb-1.5">Tabella</div>
            <div className="flex flex-col gap-0.5">
              <button type="button" onClick={() => { editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 transition-colors">
                ➕ Inserisci tabella 3×3
              </button>
              <button type="button" onClick={() => { editor.chain().focus().addColumnAfter().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 transition-colors" disabled={!editor.can().addColumnAfter()}>
                ↔ Aggiungi colonna
              </button>
              <button type="button" onClick={() => { editor.chain().focus().addRowAfter().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 transition-colors" disabled={!editor.can().addRowAfter()}>
                ↕ Aggiungi riga
              </button>
              <button type="button" onClick={() => { editor.chain().focus().deleteColumn().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 text-red-600 transition-colors" disabled={!editor.can().deleteColumn()}>
                ✕ Elimina colonna
              </button>
              <button type="button" onClick={() => { editor.chain().focus().deleteRow().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 text-red-600 transition-colors" disabled={!editor.can().deleteRow()}>
                ✕ Elimina riga
              </button>
              <button type="button" onClick={() => { editor.chain().focus().deleteTable().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 text-red-600 transition-colors" disabled={!editor.can().deleteTable()}>
                🗑️ Elimina tabella
              </button>
              <hr className="border-neutral-100 my-1" />
              <button type="button" onClick={() => { editor.chain().focus().mergeCells().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 transition-colors" disabled={!editor.can().mergeCells()}>
                ⊞ Unisci celle
              </button>
              <button type="button" onClick={() => { editor.chain().focus().splitCell().run(); setShowTableMenu(false); }} className="text-left text-xs px-2 py-1.5 rounded hover:bg-neutral-100 transition-colors" disabled={!editor.can().splitCell()}>
                ⊟ Dividi cella
              </button>
            </div>
          </div>
        )}
      </div>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      {/* ── Media ── */}
      <Btn onClick={addImageUrl} title="Immagine da URL">
        🖼️
      </Btn>
      <Btn onClick={addYoutube} title="Video YouTube">
        ▶️
      </Btn>
      <Btn onClick={() => fileInputRef.current?.click()} title="Carica file (immagine, video, audio, PDF…)">
        📎
      </Btn>

      <span className="w-px h-5 bg-neutral-300 mx-1" />

      {/* ── Undo/Redo ── */}
      <Btn disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()} title="Annulla">
        ↩
      </Btn>
      <Btn disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()} title="Ripristina">
        ↪
      </Btn>

      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        multiple
        accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip"
        onChange={handleFileSelect}
      />
    </div>
  );
}

/* ── Editor ────────────────────────────────────────────────── */

/** Image ridimensionabile con NodeView React */
const ResizableImage = Image.extend({
  draggable: true,

  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => {
          // Prova prima l'attributo width, poi lo style inline
          const w = el.getAttribute("width");
          if (w) return parseInt(w, 10);
          const sw = el.style.width;
          if (sw && sw.endsWith("px")) return parseInt(sw, 10);
          return null;
        },
        renderHTML: (attrs) => {
          if (!attrs.width) return {};
          return { width: attrs.width };
        },
      },
      height: {
        default: null,
        parseHTML: (el) => {
          const h = el.getAttribute("height");
          if (h) return parseInt(h, 10);
          const sh = el.style.height;
          if (sh && sh.endsWith("px")) return parseInt(sh, 10);
          return null;
        },
        renderHTML: (attrs) => {
          if (!attrs.height) return {};
          return { height: attrs.height };
        },
      },
      textAlign: {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-text-align") || "center",
        renderHTML: (attrs) => ({ "data-text-align": attrs.textAlign }),
      },
    };
  },

  /** Genera l'HTML per il salvataggio — aggiunge style inline per le dimensioni */
  renderHTML({ HTMLAttributes }) {
    const style: string[] = [];
    if (HTMLAttributes.width) style.push(`width:${HTMLAttributes.width}px`);
    if (HTMLAttributes.height) style.push(`height:${HTMLAttributes.height}px`);
    if (style.length > 0) style.push("max-width:100%");
    return [
      "img",
      {
        ...HTMLAttributes,
        style: style.length > 0 ? style.join(";") : undefined,
      },
    ];
  },

  addNodeView() {
    return ReactNodeViewRenderer(ResizableImageNodeView);
  },
});

export function TipTapEditor({ content, onChange, placeholder }: TipTapEditorProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const dropHandlerRef = useRef<((files: File[]) => Promise<void>) | undefined>(undefined);
  const dragCounterRef = useRef(0);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      ResizableImage.configure({ inline: false, allowBase64: false }),
      Link.configure({ openOnClick: false, autolink: true }),
      Youtube.configure({ width: 640, height: 360 }),
      Placeholder.configure({ placeholder: placeholder ?? "Scrivi il contenuto qui…" }),
      TextStyle,
      Color,
      Highlight.configure({ multicolor: true }),
      TextAlign,
      Underline,
      Table.configure({ resizable: true }),
      TableRow,
      TableCell,
      TableHeader,
    ],
    content,
    onUpdate({ editor: ed }) {
      onChange(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class: "tiptap-content prose max-w-none min-h-[300px] px-4 py-3 focus:outline-none",
      },
      handlePaste(_view, event) {
        const items = event.clipboardData?.items;
        if (!items) return false;
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            event.preventDefault();
            const file = item.getAsFile();
            if (file) dropHandlerRef.current?.([file]);
            return true;
          }
        }
        return false;
      },
      handleDrop(_view, event, _slice, moved) {
        // Se l'immagine è mossa internamente all'editor, lascia fare a TipTap
        if (moved) return false;
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        // Solo se ci sono file reali (non drag interno di nodi)
        const hasRealFiles = Array.from(files).some(
          (f) => f.type.startsWith("image/") || f.type.startsWith("video/") || f.type.startsWith("audio/") || f.type === "application/pdf" || f.size > 0,
        );
        if (!hasRealFiles) return false;
        event.preventDefault();
        dropHandlerRef.current?.(Array.from(files));
        return true;
      },
    },
  });

  // Aggiorna il ref dopo che l'editor è pronto
  useEffect(() => {
    dropHandlerRef.current = async (files: File[]) => {
      if (!editor) return;
      setUploading(true);
      try {
        for (const file of files) {
          const { url } = await uploadAndGetUrl(file);
          insertMediaIntoEditor(editor, url, file.name, mimeCategory(file.type));
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : "Errore durante l'upload");
      } finally {
        setUploading(false);
        setDragOver(false);
        dragCounterRef.current = 0;
      }
    };
  }, [editor]);

  /**
   * Gestione drag overlay: usiamo un counter per evitare flicker
   * quando si entra/esce da elementi figli.
   */
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current++;
    if (dragCounterRef.current === 1) setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) setDragOver(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    dragCounterRef.current = 0;
    setDragOver(false);
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      dropHandlerRef.current?.(Array.from(files));
    }
  }, []);

  return (
    <div
      className={`border rounded-lg bg-white transition-colors relative ${
        dragOver ? "border-[#4a90c4] ring-2 ring-[#4a90c4]/20" : "border-neutral-300"
      }`}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      <Toolbar
        editor={editor}
        onUploadStart={() => setUploading(true)}
        onUploadEnd={() => setUploading(false)}
      />

      {uploading && (
        <div className="bg-blue-50 border-b border-blue-200 px-4 py-2 text-xs text-blue-700 flex items-center gap-2">
          <svg className="animate-spin h-3.5 w-3.5" viewBox="0 0 24 24" fill="none">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Upload in corso…
        </div>
      )}

      <EditorContent editor={editor} />

      {/* Overlay drag & drop — copre l'intera area editor */}
      {dragOver && !uploading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#4a90c4]/10 border-2 border-dashed border-[#4a90c4] rounded-lg pointer-events-none">
          <div className="bg-white/95 backdrop-blur-sm rounded-xl px-6 py-4 shadow-lg text-center">
            <div className="text-2xl mb-1">📁</div>
            <p className="text-sm font-semibold text-[#1a3a5c]">Rilascia per caricare</p>
            <p className="text-[10px] text-neutral-500 mt-0.5">Immagini, video, PDF…</p>
          </div>
        </div>
      )}
    </div>
  );
}
