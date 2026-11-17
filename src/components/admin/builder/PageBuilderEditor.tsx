"use client";

import { useState, useCallback } from "react";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { SortableBlock } from "./SortableBlock";
import { BlockSettingsPanel } from "./BlockSettings";
import {
  type Block,
  type BlockType,
  BLOCK_CATALOG,
  createDefaultBlock,
  createBlockId,
  serializeBlocks,
  deserializeBlocks,
  isBlockContent,
} from "./types";

interface PageBuilderEditorProps {
  content: string;
  onChange: (serialized: string) => void;
  /** Blocchi predefiniti (per mostrare "Carica predefiniti" quando l'editor è vuoto) */
  defaultBlocks?: Block[];
  /** Callback per ripristinare i predefiniti */
  onResetDefaults?: () => void;
}

export function PageBuilderEditor({ content, onChange, defaultBlocks, onResetDefaults }: PageBuilderEditorProps) {
  // Se il contenuto è HTML puro, avvia con un blocco HTML
  const initial = isBlockContent(content)
    ? deserializeBlocks(content)
    : content.trim()
      ? [{ id: "legacy_html", type: "html" as const, props: { code: content } }]
      : [];

  const [blocks, setBlocks] = useState<Block[]>(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [catalogOpen, setCatalogOpen] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const selectedBlock = blocks.find((b) => b.id === selectedId) ?? null;

  const sync = useCallback(
    (newBlocks: Block[]) => {
      setBlocks(newBlocks);
      onChange(serializeBlocks(newBlocks));
    },
    [onChange],
  );

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIdx = blocks.findIndex((b) => b.id === active.id);
      const newIdx = blocks.findIndex((b) => b.id === over.id);
      if (oldIdx !== -1 && newIdx !== -1) {
        sync(arrayMove(blocks, oldIdx, newIdx));
      }
    },
    [blocks, sync],
  );

  const addBlock = useCallback(
    (type: BlockType) => {
      const newBlock = createDefaultBlock(type);
      const newBlocks = [...blocks, newBlock];
      sync(newBlocks);
      setSelectedId(newBlock.id);
      setCatalogOpen(false);
    },
    [blocks, sync],
  );

  /** Carica i blocchi predefiniti (sovrascrive il contenuto attuale) */
  const loadDefaults = useCallback(() => {
    if (!defaultBlocks || defaultBlocks.length === 0) return;
    // Rigenera gli id per evitare conflitti con blocchi già esistenti
    const freshBlocks = defaultBlocks.map((b) => ({
      ...JSON.parse(JSON.stringify(b)),
      id: createBlockId(),
    })) as Block[];
    sync(freshBlocks);
    setSelectedId(null);
  }, [defaultBlocks, sync]);

  const duplicateBlock = useCallback(
    (id: string) => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const original = blocks[idx];
      const clone: Block = {
        ...JSON.parse(JSON.stringify(original)),
        id: `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      };
      const newBlocks = [...blocks];
      newBlocks.splice(idx + 1, 0, clone);
      sync(newBlocks);
      setSelectedId(clone.id);
    },
    [blocks, sync],
  );

  const removeBlock = useCallback(
    (id: string) => {
      if (!confirm("Eliminare questo blocco?")) return;
      sync(blocks.filter((b) => b.id !== id));
      if (selectedId === id) setSelectedId(null);
    },
    [blocks, sync, selectedId],
  );

  const updateBlock = useCallback(
    (id: string, updater: (block: Block) => Block) => {
      sync(blocks.map((b) => (b.id === id ? updater(b) : b)));
    },
    [blocks, sync],
  );

  const moveBlock = useCallback(
    (id: string, direction: "up" | "down") => {
      const idx = blocks.findIndex((b) => b.id === id);
      if (idx === -1) return;
      const newIdx = direction === "up" ? idx - 1 : idx + 1;
      if (newIdx < 0 || newIdx >= blocks.length) return;
      sync(arrayMove(blocks, idx, newIdx));
    },
    [blocks, sync],
  );

  return (
    <div className="flex gap-4 min-h-[600px]">
      {/* ─── Canvas ──────────────────────────── */}
      <div className="flex-1 min-w-0">
        {/* Toolbar */}
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">
            {blocks.length} blocc{blocks.length === 1 ? "o" : "hi"}
          </span>
          <div className="flex items-center gap-2">
            {defaultBlocks && defaultBlocks.length > 0 && onResetDefaults && (
              <button
                type="button"
                onClick={onResetDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 bg-amber-50 text-amber-700 text-xs font-semibold hover:bg-amber-100 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Ripristina predefinita
              </button>
            )}
            <button
              type="button"
              onClick={() => setCatalogOpen(!catalogOpen)}
              className="inline-flex items-center gap-1.5 bg-[#1a3a5c] text-white px-3 py-1.5 rounded-lg text-xs font-medium hover:bg-[#2a5a8c] transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Aggiungi blocco
            </button>
          </div>
        </div>

        {/* Block Catalog */}
        {catalogOpen && (
          <div className="mb-4 bg-white border border-neutral-200 rounded-xl p-3 shadow-lg">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {BLOCK_CATALOG.map((item) => (
                <button
                  key={item.type}
                  type="button"
                  onClick={() => addBlock(item.type)}
                  className="flex flex-col items-center gap-1 p-3 rounded-lg border border-neutral-100 hover:border-[#4a90c4] hover:bg-[#4a90c4]/5 transition-all text-center group"
                >
                  <span className="text-xl">{item.icon}</span>
                  <span className="text-xs font-semibold text-neutral-700 group-hover:text-[#1a3a5c]">
                    {item.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Blocks area */}
        {blocks.length === 0 ? (
          <div className="space-y-3">
            {/* Pulsante carica predefiniti — se disponibili */}
            {defaultBlocks && defaultBlocks.length > 0 && (
              <button
                type="button"
                onClick={loadDefaults}
                className="w-full border-2 border-[#4a90c4] bg-[#4a90c4]/5 rounded-xl p-6 text-center hover:bg-[#4a90c4]/10 transition-colors group"
              >
                <div className="text-4xl mb-2">📋</div>
                <p className="text-[#1a3a5c] font-semibold">Carica blocchi predefiniti</p>
                <p className="text-neutral-400 text-sm mt-1">
                  Inizia con i {defaultBlocks.length} blocchi della pagina predefinita
                </p>
              </button>
            )}
            <div
              className="border-2 border-dashed border-neutral-300 rounded-xl p-12 text-center cursor-pointer hover:border-[#4a90c4] transition-colors"
              onClick={() => setCatalogOpen(true)}
            >
              <div className="text-4xl mb-3">📄</div>
              <p className="text-neutral-500 font-medium">Pagina vuota</p>
              <p className="text-neutral-400 text-sm mt-1">Clicca per aggiungere il primo blocco</p>
            </div>
          </div>
        ) : (
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={blocks.map((b) => b.id)} strategy={verticalListSortingStrategy}>
              <div className="space-y-2">
                {blocks.map((block) => (
                  <SortableBlock
                    key={block.id}
                    block={block}
                    isSelected={selectedId === block.id}
                    onSelect={() => setSelectedId(block.id)}
                    onRemove={() => removeBlock(block.id)}
                    onDuplicate={() => duplicateBlock(block.id)}
                    onMoveUp={() => moveBlock(block.id, "up")}
                    onMoveDown={() => moveBlock(block.id, "down")}
                    onUpdate={(updater: (b: Block) => Block) => updateBlock(block.id, updater)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>
        )}

        {/* Pulsante aggiungi in fondo */}
        {blocks.length > 0 && (
          <button
            type="button"
            onClick={() => setCatalogOpen(true)}
            className="mt-3 w-full py-2 border-2 border-dashed border-neutral-200 rounded-lg text-neutral-400 text-sm hover:border-[#4a90c4] hover:text-[#4a90c4] transition-colors"
          >
            + Aggiungi blocco
          </button>
        )}
      </div>

      {/* ─── Settings Panel ──────────────────── */}
      {selectedBlock && (
        <div className="w-72 shrink-0">
          <div className="sticky top-0">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                Impostazioni
              </h3>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="text-neutral-400 hover:text-neutral-600 text-xs"
              >
                ✕
              </button>
            </div>
            <BlockSettingsPanel
              block={selectedBlock}
              onChange={(updated: Block) => updateBlock(selectedBlock.id, () => updated)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

