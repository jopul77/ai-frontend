"use client";

import { useCallback, useEffect, useState } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  api,
  type AiChainProviderEntry,
  type AiChainScope,
  type AiChainSettings,
} from "@/lib/api";

/**
 * Pagina admin /admin/ai-chain.
 *
 * Riordina (drag & drop) e abilita/disabilita i provider AI per "scope":
 * i base mode TEXT/OCR e i contesti (analisi, embeddings, citazioni,
 * rassegna stampa, topics). Un contesto senza override eredita dal base mode.
 * Backend: GET /api/admin/ai/chain, PUT /api/admin/ai/chain/{scope}.
 */

const SCOPES: ReadonlyArray<{ key: AiChainScope; label: string; hint: string }> = [
  { key: "TEXT", label: "Testo (base)", hint: "Default per tutti i contesti testuali senza override." },
  { key: "OCR", label: "OCR / vision (base)", hint: "Analisi delle locandine eventi (immagini)." },
  { key: "ANALYSIS", label: "Analisi", hint: "Generazione/analisi approfondimenti." },
  { key: "EMBEDDINGS", label: "Embeddings", hint: "Vettori per similarità e citazioni." },
  { key: "CITATIONS", label: "Citazioni", hint: "Match delle citazioni." },
  { key: "PRESS_SEARCH", label: "Rassegna stampa", hint: "Ranking dei risultati press-search." },
  { key: "TOPICS", label: "Topics", hint: "Estrazione topics autore/relatore." },
];

const PROVIDER_LABELS: Readonly<Record<string, string>> = {
  "gemini": "Gemini",
  "gemini-cb": "Gemini (circuit breaker)",
  "openai": "OpenAI",
  "mistral": "Mistral",
  "cerebras": "Cerebras",
  "github": "GitHub Models",
  "openrouter": "OpenRouter",
};

function labelFor(provider: string): string {
  return PROVIDER_LABELS[provider] ?? provider;
}

function ProviderRow({
  entry,
  onToggle,
}: Readonly<{
  entry: AiChainProviderEntry;
  onToggle: (provider: string) => void;
}>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id: entry.provider });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 shadow-sm"
    >
      <button
        type="button"
        aria-label="Trascina per riordinare"
        className="cursor-grab select-none px-1 text-lg leading-none text-neutral-400 hover:text-neutral-700"
        {...attributes}
        {...listeners}
      >
        ⠿
      </button>
      <span className="flex-1 font-medium text-neutral-800">{labelFor(entry.provider)}</span>
      <label className="inline-flex cursor-pointer items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={entry.enabled}
          onChange={() => onToggle(entry.provider)}
          className="h-4 w-4 accent-[#1a3a5c]"
        />{" "}
        <span className={entry.enabled ? "text-neutral-700" : "text-neutral-400"}>
          {entry.enabled ? "Attivo" : "Disattivo"}
        </span>
      </label>
    </li>
  );
}

export default function AdminAiChainPage() {
  const [settings, setSettings] = useState<AiChainSettings>({});
  const [scope, setScope] = useState<AiChainScope>("TEXT");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedScope, setSavedScope] = useState<AiChainScope | null>(null);

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSettings(await api.aiChain.get());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di caricamento");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const entries = settings[scope] ?? [];

  const setEntries = (next: AiChainProviderEntry[]) => {
    setSavedScope(null);
    setSettings((prev) => ({ ...prev, [scope]: next }));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = entries.findIndex((e) => e.provider === active.id);
    const newIndex = entries.findIndex((e) => e.provider === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    setEntries(arrayMove(entries, oldIndex, newIndex));
  };

  const toggle = (provider: string) => {
    setEntries(entries.map((e) => (e.provider === provider ? { ...e, enabled: !e.enabled } : e)));
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    setSavedScope(null);
    try {
      const updated = await api.aiChain.update(scope, entries);
      setSettings((prev) => ({ ...prev, [scope]: updated }));
      setSavedScope(scope);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di salvataggio");
    } finally {
      setSaving(false);
    }
  };

  const activeScope = SCOPES.find((s) => s.key === scope);

  return (
    <main className="px-4 py-8 sm:px-6">
      <header className="mb-6 max-w-2xl">
        <h1 className="text-2xl font-extrabold text-[#1a3a5c]">Catena provider AI</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Scegli uno scope, trascina per cambiare l&apos;ordine di fallback e usa
          gli interruttori per escludere un provider. Un contesto senza modifiche
          eredita dal base mode (TEXT/OCR). I provider si gestiscono in{" "}
          <a href="/admin/ai-providers" className="underline hover:text-neutral-700">
            Provider AI
          </a>
          .
        </p>
      </header>

      {error && (
        <p className="mb-4 max-w-2xl rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="mb-5 flex flex-wrap gap-2">
        {SCOPES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => setScope(s.key)}
            className={
              s.key === scope
                ? "rounded-lg bg-[#1a3a5c] px-3 py-1.5 text-sm font-medium text-white"
                : "rounded-lg border border-neutral-300 px-3 py-1.5 text-sm text-neutral-700 hover:bg-neutral-50"
            }
          >
            {s.label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-neutral-500">Caricamento…</p>
      ) : (
        <section className="max-w-2xl">
          {activeScope && <p className="mb-3 text-sm text-neutral-500">{activeScope.hint}</p>}
          {entries.length === 0 ? (
            <p className="rounded-lg border border-dashed border-neutral-300 px-3 py-6 text-center text-sm text-neutral-400">
              Nessun provider disponibile (manca la API key?).
            </p>
          ) : (
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
              <SortableContext items={entries.map((e) => e.provider)} strategy={verticalListSortingStrategy}>
                <ul className="flex flex-col gap-2">
                  {entries.map((entry) => (
                    <ProviderRow key={entry.provider} entry={entry} onToggle={toggle} />
                  ))}
                </ul>
              </SortableContext>
            </DndContext>
          )}

          <div className="mt-4 flex items-center gap-3">
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving || entries.length === 0}
              className="rounded-lg bg-[#1a3a5c] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#16314e] disabled:opacity-50"
            >
              {saving ? "Salvataggio…" : "Salva ordine"}
            </button>
            {savedScope === scope && <span className="text-sm text-green-700">Salvato ✓</span>}
          </div>
        </section>
      )}
    </main>
  );
}
