"use client";

import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type Block } from "./types";
import { BlockPreview } from "./BlockPreview";

interface SortableBlockProps {
  block: Block;
  isSelected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onDuplicate: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onUpdate: (updater: (b: Block) => Block) => void;
}

const TYPE_LABELS: Record<string, string> = {
  text: "Testo",
  image: "Immagine",
  hero: "Hero",
  heroCarousel: "Carosello Hero",
  columns: "Colonne",
  video: "Video",
  quote: "Citazione",
  cta: "Call to Action",
  spacer: "Spaziatore",
  html: "HTML",
  cards: "Schede",
  map: "Mappa",
  eventsGrid: "Griglia Eventi",
  youtubeGallery: "Galleria YouTube",
  donationBanner: "Banner Donazione",
  approfondimentiGrid: "Griglia Approfondimenti",
  socialCta: "CTA Social",
  speakersCloud: "Tag Cloud Relatori",
};

export function SortableBlock({
  block,
  isSelected,
  onSelect,
  onRemove,
  onDuplicate,
  onMoveUp,
  onMoveDown,
  onUpdate,
}: SortableBlockProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : "auto" as const,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      className={`group relative rounded-lg border transition-all ${
        isSelected
          ? "border-[#4a90c4] ring-2 ring-[#4a90c4]/20"
          : "border-neutral-200 hover:border-neutral-300"
      }`}
    >
      {/* ─── Block Header ─────────────────── */}
      <div className="flex items-center gap-1.5 px-2 py-1 bg-neutral-50 rounded-t-lg border-b border-neutral-100">
        {/* Drag handle */}
        <button
          type="button"
          className="cursor-grab active:cursor-grabbing text-neutral-300 hover:text-neutral-500 p-0.5"
          {...attributes}
          {...listeners}
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
            <path d="M7 2a2 2 0 10.001 4.001A2 2 0 007 2zm0 6a2 2 0 10.001 4.001A2 2 0 007 8zm0 6a2 2 0 10.001 4.001A2 2 0 007 14zm6-8a2 2 0 10-.001-4.001A2 2 0 0013 6zm0 2a2 2 0 10.001 4.001A2 2 0 0013 8zm0 6a2 2 0 10.001 4.001A2 2 0 0013 14z" />
          </svg>
        </button>

        {/* Type label */}
        <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider">
          {TYPE_LABELS[block.type] ?? block.type}
        </span>

        {/* Actions - visible on hover or when selected */}
        <div className={`ml-auto flex items-center gap-0.5 ${isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"} transition-opacity`}>
          <button type="button" onClick={(e) => { e.stopPropagation(); onMoveUp(); }} title="Sposta su"
            className="p-0.5 text-neutral-400 hover:text-neutral-600 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
            </svg>
          </button>
          <button type="button" onClick={(e) => { e.stopPropagation(); onMoveDown(); }} title="Sposta giù"
            className="p-0.5 text-neutral-400 hover:text-neutral-600 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
            </svg>
          </button>
          <button type="button" onClick={(e) => { e.stopPropagation(); onDuplicate(); }} title="Duplica"
            className="p-0.5 text-neutral-400 hover:text-neutral-600 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M7 9a2 2 0 012-2h6a2 2 0 012 2v6a2 2 0 01-2 2H9a2 2 0 01-2-2V9z" />
              <path d="M5 3a2 2 0 00-2 2v6a2 2 0 002 2V5h8a2 2 0 00-2-2H5z" />
            </svg>
          </button>
          <button type="button" onClick={(e) => { e.stopPropagation(); onRemove(); }} title="Elimina"
            className="p-0.5 text-red-400 hover:text-red-600 rounded">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
            </svg>
          </button>
        </div>
      </div>

      {/* ─── Block Preview ────────────────── */}
      <div className="bg-white rounded-b-lg overflow-hidden">
        <BlockPreview block={block} onUpdate={onUpdate} />
      </div>
    </div>
  );
}

