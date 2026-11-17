"use client";

import { useState } from "react";
import { type Block } from "./types";
import { TipTapEditor } from "@/components/admin/TipTapEditor";
import { makeImagesResponsive } from "@/lib/sanitize-html";

interface BlockPreviewProps {
  block: Block;
  onUpdate: (updater: (b: Block) => Block) => void;
}

export function BlockPreview({ block, onUpdate }: BlockPreviewProps) {
  switch (block.type) {
    case "text":
      return (
        <div className="p-2">
          <TipTapEditor
            content={block.props.html}
            onChange={(html) =>
              onUpdate((b) => ({ ...b, props: { ...b.props, html } }) as Block)
            }
            placeholder="Scrivi il testo…"
          />
        </div>
      );

    case "image":
      return (
        <div className="p-4">
          {block.props.src ? (
            <div className="text-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={block.props.src}
                alt={block.props.alt}
                className={`max-w-full h-auto mx-auto ${block.props.rounded ? "rounded-xl" : ""} ${block.props.shadow ? "shadow-lg" : ""}`}
              />
              {block.props.caption && (
                <p className="text-sm text-neutral-500 mt-2">{block.props.caption}</p>
              )}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-neutral-400">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm">Configura l&apos;immagine nel pannello →</span>
            </div>
          )}
        </div>
      );

    case "hero":
      return (
        <div
          className="relative overflow-hidden rounded-b-lg"
          style={{
            backgroundColor: block.props.bgColor || "#1a3a5c",
            backgroundImage: block.props.bgImage ? `url(${block.props.bgImage})` : undefined,
            backgroundSize: "cover",
            backgroundPosition: "center",
          }}
        >
          {block.props.overlay && block.props.bgImage && (
            <div className="absolute inset-0 bg-black/40" />
          )}
          <div className={`relative z-10 px-8 py-12 text-${block.props.align || "center"}`} style={{ color: block.props.textColor || "#ffffff" }}>
            <h2 className="text-2xl sm:text-3xl font-extrabold mb-2">{block.props.title || "Titolo"}</h2>
            {block.props.subtitle && <p className="text-lg opacity-80">{block.props.subtitle}</p>}
            {block.props.ctaText && (
              <span className="inline-block mt-4 px-6 py-2.5 bg-white/20 rounded-lg font-semibold text-sm">
                {block.props.ctaText}
              </span>
            )}
          </div>
        </div>
      );

    case "columns":
      return (
        <div className="p-4">
          <div
            className="grid gap-4"
            style={{ gridTemplateColumns: `repeat(${block.props.columns.length}, 1fr)` }}
          >
            {block.props.columns.map((col, i) => (
              <div key={i} className="border border-dashed border-neutral-200 rounded-lg p-2 min-h-[60px]">
                <TipTapEditor
                  content={col.html}
                  onChange={(html) =>
                    onUpdate((b) => {
                      if (b.type !== "columns") return b;
                      const newCols = [...b.props.columns];
                      newCols[i] = { ...newCols[i], html };
                      return { ...b, props: { ...b.props, columns: newCols } };
                    })
                  }
                  placeholder={`Colonna ${i + 1}`}
                />
              </div>
            ))}
          </div>
        </div>
      );

    case "video": {
      const embedUrl = getYouTubeEmbedUrl(block.props.url);
      return (
        <div className="p-4">
          {embedUrl ? (
            <div className="aspect-video rounded-lg overflow-hidden">
              <iframe
                src={embedUrl}
                className="w-full h-full"
                allowFullScreen
                title="Video"
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-neutral-400">
              <span className="text-3xl mb-2">▶️</span>
              <span className="text-sm">{block.props.url || "Inserisci URL video nel pannello →"}</span>
            </div>
          )}
          {block.props.caption && (
            <p className="text-sm text-neutral-500 text-center mt-2">{block.props.caption}</p>
          )}
        </div>
      );
    }

    case "quote":
      return (
        <div className="p-6">
          {block.props.variant === "section" && (
            <div className="text-[9px] font-bold text-[#4a90c4] uppercase tracking-wider mb-2">📐 Stile sezione (sfondo gradiente)</div>
          )}
          <blockquote className="border-l-4 border-[#4a90c4] pl-5 italic text-neutral-700 text-lg leading-relaxed">
            &ldquo;{block.props.text}&rdquo;
          </blockquote>
          {block.props.author && (
            <p className="mt-3 pl-5 font-semibold text-neutral-500">— {block.props.author}</p>
          )}
          {block.props.href?.trim() && (
            <p className="mt-2 pl-5 text-[10px] text-[#4a90c4]">🔗 Blocco cliccabile → {block.props.href.trim()}</p>
          )}
        </div>
      );

    case "cta":
      return (
        <div
          className="px-8 py-10 text-center rounded-b-lg"
          style={{
            backgroundColor: block.props.bgColor || "#1a3a5c",
            color: block.props.textColor || "#ffffff",
          }}
        >
          <h3 className="text-xl font-bold mb-2">{block.props.title}</h3>
          {block.props.description && <p className="opacity-80 mb-4">{block.props.description}</p>}
          <span className="inline-block bg-white/20 px-6 py-2.5 rounded-lg font-semibold text-sm">
            {block.props.buttonText || "Scopri di più"}
          </span>
        </div>
      );

    case "spacer":
      return (
        <div className="flex items-center justify-center text-neutral-300" style={{ height: block.props.height }}>
          <span className="text-xs border border-dashed border-neutral-200 px-2 py-0.5 rounded">
            ↕ {block.props.height}
          </span>
        </div>
      );

    case "html":
      return <HtmlBlockPreview block={block} onUpdate={onUpdate} />;

    case "cards":
      return (
        <div className="p-4">
          <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${block.props.columns || 3}, 1fr)` }}>
            {block.props.cards.map((card, i) => (
              <div
                key={i}
                className="text-center p-4 rounded-xl border border-neutral-100"
                style={{ backgroundColor: card.bgColor || "#f9fafb" }}
              >
                {card.icon && <div className="text-2xl mb-2">{card.icon}</div>}
                <h4 className="font-bold text-[#1a3a5c] text-sm mb-1">{card.title}</h4>
                <p className="text-xs text-neutral-600">{card.description}</p>
              </div>
            ))}
          </div>
        </div>
      );

    case "map":
      return (
        <div className="p-4">
          {block.props.address && (
            <div className="flex items-center gap-2 mb-2 text-sm text-neutral-600">
              <span>📍</span>
              <span>{block.props.address}</span>
            </div>
          )}
          {block.props.embedUrl ? (
            <div className="rounded-lg overflow-hidden border border-neutral-200">
              <iframe
                src={block.props.embedUrl}
                width="100%"
                height="200"
                style={{ border: 0 }}
                loading="lazy"
                title={block.props.address || "Mappa"}
              />
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-neutral-400 bg-neutral-50 rounded-lg border border-dashed border-neutral-200">
              <span className="text-3xl mb-2">📍</span>
              <span className="text-sm">Configura la mappa nel pannello →</span>
            </div>
          )}
        </div>
      );

    case "heroCarousel": {
      const mode = block.props.mode;
      const items = block.props.manualItems ?? [];
      return (
        <div className="p-4">
          <div className="bg-gradient-to-br from-[#1a3a5c] to-[#0f2a45] rounded-xl p-5 text-white text-center">
            <div className="text-3xl mb-2">🎠</div>
            <h4 className="font-bold text-sm mb-1">Carosello Hero</h4>
            <div className="inline-block bg-white/20 px-3 py-1 rounded-full text-[11px] font-medium mb-2">
              {mode === "automatic" ? "🤖 Modalità Automatica" : "✋ Modalità Manuale"}
            </div>
            {block.props.showApertura !== false && (
              <p className="text-white/60 text-[10px]">+ Slide di apertura</p>
            )}
            {mode === "automatic" && (
              <p className="text-white/60 text-[10px] mt-1">
                Max {block.props.maxEventi ?? 2} eventi · Max {block.props.maxApprofondimentiPerCat ?? 3} approfondimenti/cat
              </p>
            )}
            {mode === "manual" && items.length > 0 && (
              <div className="mt-2 space-y-1">
                {items.map((item, i) => (
                  <div key={`${item.type}-${item.slug}`} className="bg-white/10 rounded px-2 py-1 text-[10px] text-left flex items-center gap-1.5">
                    <span className="opacity-50">{i + 1}.</span>
                    <span>{item.type === "evento" ? "📅" : "📄"}</span>
                    <span className="truncate">{item.label || item.slug}</span>
                  </div>
                ))}
              </div>
            )}
            {mode === "manual" && items.length === 0 && (
              <p className="text-amber-300 text-[10px] mt-1">⚠ Nessun elemento selezionato</p>
            )}
          </div>
        </div>
      );
    }

    case "eventsGrid":
      return (
        <div className="p-4">
          <div className="bg-neutral-50 rounded-xl p-5 text-center border border-neutral-200">
            <div className="text-3xl mb-2">📅</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Griglia Eventi"}</h4>
            <p className="text-[10px] text-neutral-500">
              Mostra fino a {block.props.maxItems ?? 10} eventi · Dati caricati dinamicamente
            </p>
            {block.props.showArchiveLink && (
              <p className="text-[10px] text-[#4a90c4] mt-1">{block.props.archiveLinkText || "Link archivio"}</p>
            )}
          </div>
        </div>
      );

    case "eventiEsterni":
      return (
        <div className="p-4">
          <div className="bg-amber-50 rounded-xl p-5 text-center border border-amber-200">
            <div className="text-3xl mb-2">📣</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Eventi segnalati"}</h4>
            <p className="text-[10px] text-neutral-500">
              Fino a {block.props.maxItems ?? 3} eventi esterni · dinamico (sparisce se vuoto)
            </p>
            {block.props.showArchiveLink && (
              <p className="text-[10px] text-amber-700 mt-1">{block.props.archiveLinkText || "Vedi altri →"}</p>
            )}
          </div>
        </div>
      );

    case "eventoPromo":
      return (
        <div className="p-4">
          <div className="bg-neutral-50 rounded-xl p-5 text-center border border-neutral-200">
            <div className="text-3xl mb-2">🎟️</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">
              Widget {block.props.kind === "esterno" ? "evento segnalato" : "evento"}
            </h4>
            <p className="text-[10px] text-neutral-500">
              {block.props.slug ? <>slug: <span className="font-mono">{block.props.slug}</span></> : "⚠ slug non impostato"}
            </p>
          </div>
        </div>
      );

    case "youtubeGallery": {
      const vids = block.props.videos ?? [];
      return (
        <div className="p-4">
          <div className="bg-neutral-900 rounded-xl p-5 text-center text-white">
            <div className="text-3xl mb-2">🎬</div>
            <h4 className="font-bold text-sm mb-1">{block.props.title || "Galleria YouTube"}</h4>
            <p className="text-[10px] text-white/60">{vids.length} video configurati</p>
            {vids.length > 0 && (
              <div className="mt-2 space-y-1">
                {vids.slice(0, 4).map((v, i) => (
                  <div key={i} className="bg-white/10 rounded px-2 py-1 text-[10px] text-left truncate">
                    ▶ {v.title || v.url || `Video ${i + 1}`}
                  </div>
                ))}
              </div>
            )}
            {block.props.channelUrl && (
              <p className="text-[10px] text-red-400 mt-2">📺 {block.props.channelLabel || "Canale YouTube"}</p>
            )}
          </div>
        </div>
      );
    }

    case "donationBanner":
      return (
        <div className="p-4">
          <div className="rounded-xl p-5 text-white text-center" style={{ backgroundColor: block.props.bgColor || "#1a3a5c" }}>
            <div className="text-3xl mb-2">❤️</div>
            <h4 className="font-bold text-sm mb-1 whitespace-pre-line">{block.props.title}</h4>
            <p className="text-white/70 text-xs font-mono mb-2">C.F. {block.props.codiceFiscale}</p>
            <span className="inline-block bg-white/20 px-3 py-1 rounded text-[10px] font-medium">
              {block.props.ctaText}
            </span>
          </div>
        </div>
      );

    case "approfondimentiGrid":
      return (
        <div className="p-4">
          <div className="bg-neutral-50 rounded-xl p-5 text-center border border-neutral-200">
            <div className="text-3xl mb-2">📰</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Griglia Approfondimenti"}</h4>
            <p className="text-[10px] text-neutral-500">
              Mostra fino a {block.props.maxItems ?? 6} approfondimenti · {block.props.columns ?? 3} colonne · Dati dinamici
            </p>
            {block.props.showArchiveLink && (
              <p className="text-[10px] text-[#4a90c4] mt-1">{block.props.archiveLinkText || "Link archivio"}</p>
            )}
          </div>
        </div>
      );

    case "socialCta": {
      const socialLinks = block.props.links ?? [];
      return (
        <div className="p-4">
          <div
            className="rounded-xl p-5 text-center text-white"
            style={{
              background: `linear-gradient(to bottom right, ${block.props.bgGradientFrom || "#4a90c4"}, ${block.props.bgGradientTo || "#2a5a8c"})`,
            }}
          >
            <div className="text-3xl mb-2">📣</div>
            <h4 className="font-bold text-sm mb-1">{block.props.title}</h4>
            {block.props.description && (
              <p className="text-white/70 text-[10px] mb-2">{block.props.description}</p>
            )}
            {socialLinks.length > 0 && (
              <div className="flex gap-1 justify-center flex-wrap mt-2">
                {socialLinks.map((l, i) => (
                  <span key={i} className="bg-white/20 px-2 py-0.5 rounded text-[10px] font-medium">
                    {l.type === "facebook" ? "📘" : l.type === "youtube" ? "📺" : l.type === "email" ? "✉️" : "🔗"} {l.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      );
    }

    case "speakersCloud":
      return (
        <div className="p-4">
          <div className="bg-neutral-50 rounded-xl p-5 text-center border border-neutral-200">
            <div className="text-3xl mb-2">👥</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Tag Cloud Relatori"}</h4>
            <p className="text-[10px] text-neutral-500">Nuvola nomi relatori — dati caricati dinamicamente</p>
          </div>
        </div>
      );

    case "imageGallery":
      return (
        <div className="p-4">
          <div className="bg-neutral-50 rounded-xl p-5 text-center border border-neutral-200">
            <div className="text-3xl mb-2">🖼️</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Gallery Immagini"}</h4>
            <p className="text-[10px] text-neutral-500">
              {(block.props.items ?? []).length} immagini · layout {block.props.layout ?? "grid"}
            </p>
          </div>
        </div>
      );

    case "videoGallery":
      return (
        <div className="p-4">
          <div className="bg-neutral-900 rounded-xl p-5 text-center text-white">
            <div className="text-3xl mb-2">🎥</div>
            <h4 className="font-bold text-sm mb-1">{block.props.title || "Gallery Video"}</h4>
            <p className="text-[10px] text-white/60">
              {(block.props.items ?? []).length} video · layout {block.props.layout ?? "grid"}
            </p>
          </div>
        </div>
      );

    case "audioGallery":
      return (
        <div className="p-4">
          <div className="bg-gradient-to-br from-violet-50 to-sky-50 rounded-xl p-5 text-center border border-violet-100">
            <div className="text-3xl mb-2">🎧</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Gallery Audio"}</h4>
            <p className="text-[10px] text-neutral-500">
              {(block.props.items ?? []).length} audio · layout {block.props.layout ?? "list"}
            </p>
          </div>
        </div>
      );

    case "quoteGallery": {
      const quotes = block.props.items ?? [];
      return (
        <div className="p-4">
          <div className="bg-gradient-to-br from-[#f8f6f3] to-[#f0ece6] rounded-xl p-5 text-center border border-neutral-200">
            <div className="text-3xl mb-2">💬</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">{block.props.title || "Gallery Citazioni"}</h4>
            <p className="text-[10px] text-neutral-500">
              {quotes.length} citazioni · layout {block.props.layout ?? "grid"}
            </p>
            {quotes.length > 0 && (
              <p className="text-[10px] italic text-neutral-600 mt-2 line-clamp-2">
                &ldquo;{quotes[0].text}&rdquo;
              </p>
            )}
          </div>
        </div>
      );
    }

    case "podcast":
      return (
        <div className="p-4">
          <div className="flex gap-3 items-center bg-white rounded-xl p-4 border border-neutral-200">
            {block.props.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={block.props.coverUrl} alt="" className="w-16 h-16 object-cover rounded-lg shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-neutral-100 flex items-center justify-center text-2xl shrink-0">🎙️</div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4a90c4] truncate">
                {block.props.showName || "Podcast"}
              </p>
              <h4 className="font-bold text-sm text-[#1a3a5c] truncate">{block.props.title || "Episodio"}</h4>
              <p className="text-[10px] text-neutral-500 mt-0.5">
                {block.props.provider || "amazon"}
                {block.props.listenUrl ? "" : " · ⚠ manca URL episodio"}
              </p>
            </div>
          </div>
        </div>
      );

    case "homeBlockRef":
      return (
        <div className="p-4">
          <div className="bg-sky-50 rounded-xl p-5 text-center border border-sky-200">
            <div className="text-3xl mb-2">🔗</div>
            <h4 className="font-bold text-sm text-[#1a3a5c] mb-1">Home Block (riferimento)</h4>
            <p className="text-[10px] text-neutral-500">
              {block.props.homeBlockId
                ? `ID #${block.props.homeBlockId}${block.props.label ? ` — ${block.props.label}` : ""}`
                : "⚠ Nessun blocco selezionato"}
            </p>
          </div>
        </div>
      );

    default:
      return <div className="p-4 text-neutral-400 text-sm">Blocco sconosciuto: {(block as Block).type}</div>;
  }
}

/* ── HTML Block con toggle Anteprima / Editor / Sorgente ──── */
type HtmlMode = "preview" | "editor" | "source";

function HtmlBlockPreview({
  block,
  onUpdate,
}: {
  block: Extract<Block, { type: "html" }>;
  onUpdate: (updater: (b: Block) => Block) => void;
}) {
  const [mode, setMode] = useState<HtmlMode>("preview");

  const tabs: { key: HtmlMode; label: string; icon: string }[] = [
    { key: "preview", label: "Anteprima", icon: "👁" },
    { key: "editor", label: "Editor visuale", icon: "✏️" },
    { key: "source", label: "Codice", icon: "🧩" },
  ];

  return (
    <div className="p-2">
      {/* Mode tabs */}
      <div className="flex gap-1 mb-2 border-b border-neutral-100 pb-2">
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={(e) => { e.stopPropagation(); setMode(t.key); }}
            className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
              mode === t.key
                ? "bg-[#1a3a5c] text-white"
                : "text-neutral-500 hover:bg-neutral-100"
            }`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Visual preview (rendered HTML) */}
      {mode === "preview" && (
        <div
          className="prose prose-neutral max-w-none prose-headings:text-[#1a3a5c] prose-a:text-[#4a90c4] overflow-auto max-h-[600px] rounded-lg border border-neutral-100 p-4 bg-white"
          dangerouslySetInnerHTML={{ __html: makeImagesResponsive(block.props.code) }}
        />
      )}

      {/* TipTap visual editor */}
      {mode === "editor" && (
        <TipTapEditor
          content={block.props.code}
          onChange={(html) =>
            onUpdate((b) => ({ ...b, props: { ...b.props, code: html } }) as Block)
          }
          placeholder="Modifica il contenuto visualmente…"
        />
      )}

      {/* Source code editor */}
      {mode === "source" && (
        <textarea
          value={block.props.code}
          onChange={(e) =>
            onUpdate((b) => ({ ...b, props: { ...b.props, code: e.target.value } }) as Block)
          }
          rows={20}
          className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-xs font-mono resize-y focus:border-[#4a90c4] focus:ring-1 focus:ring-[#4a90c4] outline-none bg-neutral-50"
          spellCheck={false}
          placeholder="<!-- Il tuo HTML qui -->"
        />
      )}
    </div>
  );
}

function getYouTubeEmbedUrl(url: string): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/,
  );
  return match ? `https://www.youtube-nocookie.com/embed/${match[1]}` : null;
}

