"use client";

import { useCallback, useEffect, useState } from "react";
import {
  api,
  type AiProviderConfig,
  type AiProviderConfigInput,
} from "@/lib/api";

/**
 * Pagina admin /admin/ai-providers.
 *
 * Registry dinamico dei provider AI: aggiungi/riconfigura/disabilita provider
 * OpenAI-compatibili senza toccare il codice né riavviare.
 * Backend: GET/PUT/DELETE /api/admin/ai/providers. Le API key sono salvate
 * cifrate (AES-GCM) e mai restituite: il campo mostra solo se è impostata.
 *
 * L'ordine di fallback e l'on/off per contesto si gestiscono in /admin/ai-chain.
 */

type FormState = {
  name: string;
  baseUrl: string;
  model: string;
  ocrModel: string;
  embeddingModel: string;
  chatCompletionsPath: string;
  apiKey: string;
  enabled: boolean;
};

const EMPTY_FORM: FormState = {
  name: "",
  baseUrl: "",
  model: "",
  ocrModel: "",
  embeddingModel: "",
  chatCompletionsPath: "/v1/chat/completions",
  apiKey: "",
  enabled: true,
};

/**
 * Provider built-in (hanno un adapter dedicato nel codice): la riga su DB è un
 * OVERRIDE di key/model rispetto ai valori env. I default qui sotto pre-popolano
 * il form quando non esiste ancora un override. Per GEMINI: `model` = modello
 * testo, `ocrModel` = modello vision usato per leggere le locandine.
 */
const BUILTIN_DEFAULTS: ReadonlyArray<{
  name: string;
  label: string;
  baseUrl: string;
  model: string;
  ocrModel: string;
  chatCompletionsPath: string;
}> = [
  {
    name: "gemini",
    label: "Gemini",
    baseUrl: "https://generativelanguage.googleapis.com",
    model: "gemini-2.0-flash",
    ocrModel: "gemini-2.0-flash",
    chatCompletionsPath: "",
  },
  {
    name: "mistral",
    label: "Mistral",
    baseUrl: "https://api.mistral.ai",
    model: "mistral-small-latest",
    ocrModel: "pixtral-12b-2409",
    chatCompletionsPath: "/v1/chat/completions",
  },
  {
    name: "cerebras",
    label: "Cerebras",
    baseUrl: "https://api.cerebras.ai",
    model: "gpt-oss-120b",
    ocrModel: "gpt-oss-120b",
    chatCompletionsPath: "/v1/chat/completions",
  },
  {
    name: "github",
    label: "GitHub Models",
    baseUrl: "https://models.inference.ai.azure.com",
    model: "gpt-4o-mini",
    ocrModel: "gpt-4o-mini",
    chatCompletionsPath: "/chat/completions",
  },
  {
    name: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    ocrModel: "meta-llama/llama-3.2-11b-vision-instruct:free",
    chatCompletionsPath: "/v1/chat/completions",
  },
];

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  disabled = false,
}: Readonly<{
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
}>) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="font-medium text-neutral-700">{label}</span>
      <input
        type={type}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-lg border border-neutral-300 px-3 py-2 text-sm disabled:bg-neutral-100"
      />
    </label>
  );
}

export default function AdminAiProvidersPage() {
  const [providers, setProviders] = useState<AiProviderConfig[]>([]);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setProviders(await api.aiProviders.list());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di caricamento");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const set = (patch: Partial<FormState>) => setForm((prev) => ({ ...prev, ...patch }));

  const startEdit = (p: AiProviderConfig) => {
    setEditingName(p.name);
    setMessage(null);
    setForm({
      name: p.name,
      baseUrl: p.baseUrl,
      model: p.model,
      ocrModel: p.ocrModel ?? "",
      embeddingModel: p.embeddingModel ?? "",
      chatCompletionsPath: p.chatCompletionsPath ?? "/v1/chat/completions",
      apiKey: "",
      enabled: p.enabled,
    });
  };

  const resetForm = () => {
    setEditingName(null);
    setForm(EMPTY_FORM);
  };

  /** Apre il form per un provider built-in: usa l'override salvato se esiste,
   *  altrimenti i default noti. Il nome resta bloccato. */
  const startBuiltin = (key: string) => {
    const existing = providers.find((p) => p.name === key);
    if (existing) {
      startEdit(existing);
      return;
    }
    const d = BUILTIN_DEFAULTS.find((b) => b.name === key);
    if (!d) return;
    setEditingName(key);
    setMessage(null);
    setForm({
      name: d.name,
      baseUrl: d.baseUrl,
      model: d.model,
      ocrModel: d.ocrModel,
      embeddingModel: "",
      chatCompletionsPath: d.chatCompletionsPath || "/v1/chat/completions",
      apiKey: "",
      enabled: true,
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" });
    }
  };

  const submit = async () => {
    if (!form.name.trim() || !form.baseUrl.trim() || !form.model.trim()) {
      setError("Nome, base URL e model sono obbligatori.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    const payload: AiProviderConfigInput = {
      baseUrl: form.baseUrl.trim(),
      apiKey: form.apiKey.trim() || undefined,
      model: form.model.trim(),
      ocrModel: form.ocrModel.trim() || null,
      embeddingModel: form.embeddingModel.trim() || null,
      chatCompletionsPath: form.chatCompletionsPath.trim() || null,
      enabled: form.enabled,
    };
    try {
      await api.aiProviders.upsert(form.name.trim().toLowerCase(), payload);
      setMessage(editingName ? "Provider aggiornato ✓" : "Provider creato ✓");
      resetForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di salvataggio");
    } finally {
      setBusy(false);
    }
  };

  const toggleEnabled = async (p: AiProviderConfig) => {
    setBusy(true);
    setError(null);
    try {
      await api.aiProviders.upsert(p.name, {
        baseUrl: p.baseUrl,
        model: p.model,
        ocrModel: p.ocrModel,
        embeddingModel: p.embeddingModel,
        chatCompletionsPath: p.chatCompletionsPath,
        enabled: !p.enabled,
      });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (name: string) => {
    setBusy(true);
    setError(null);
    try {
      await api.aiProviders.remove(name);
      if (editingName === name) resetForm();
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di eliminazione");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="px-4 py-8 sm:px-6">
      <header className="mb-8 max-w-3xl">
        <h1 className="text-2xl font-extrabold text-[#1a3a5c]">Provider AI</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Aggiungi, riconfigura o disabilita provider OpenAI-compatibili senza
          riavviare. Le API key sono salvate cifrate e non vengono mai mostrate.
          L&apos;ordine di fallback è in{" "}
          <a href="/admin/ai-chain" className="underline hover:text-neutral-700">
            Catena provider
          </a>
          .
        </p>
      </header>

      {error && (
        <p className="mb-4 max-w-3xl rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p className="mb-4 max-w-3xl rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </p>
      )}

      <section className="mb-10 max-w-3xl">
        <h2 className="mb-1 text-lg font-bold text-[#1a3a5c]">Provider built-in (override)</h2>
        <p className="mb-3 text-xs text-neutral-500">
          Cambia modello o API key dei provider integrati senza riavviare. Per
          <strong> Gemini</strong>: «Model» = modello testo, «OCR/vision model» =
          modello che legge le locandine degli eventi.
        </p>
        <div className="flex flex-wrap gap-2">
          {BUILTIN_DEFAULTS.map((b) => {
            const saved = providers.find((p) => p.name === b.name);
            return (
              <button
                key={b.name}
                type="button"
                onClick={() => startBuiltin(b.name)}
                className="rounded-lg border border-[#1a3a5c]/30 bg-white px-3 py-1.5 text-xs font-medium text-[#1a3a5c] shadow-sm hover:bg-[#1a3a5c]/5"
              >
                {b.label}
                {saved ? <span className="ml-1 text-green-600">• override</span> : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="mb-10 max-w-3xl">
        <h2 className="mb-3 text-lg font-bold text-[#1a3a5c]">Provider configurati</h2>
        {loading ? (
          <p className="text-sm text-neutral-500">Caricamento…</p>
        ) : providers.length === 0 ? (
          <p className="rounded-lg border border-dashed border-neutral-300 px-3 py-6 text-center text-sm text-neutral-400">
            Nessun provider dinamico. Aggiungine uno qui sotto.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {providers.map((p) => (
              <li
                key={p.name}
                className="flex flex-wrap items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 shadow-sm"
              >
                <span className="font-semibold text-neutral-800">{p.name}</span>
                <span className="text-xs text-neutral-500">{p.model}</span>
                <span
                  className={
                    p.apiKeySet
                      ? "rounded bg-green-100 px-2 py-0.5 text-xs text-green-700"
                      : "rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-700"
                  }
                >
                  {p.apiKeySet ? "key ✓" : "no key"}
                </span>
                <span className="flex-1" />
                <button
                  type="button"
                  onClick={() => void toggleEnabled(p)}
                  disabled={busy}
                  className={
                    p.enabled
                      ? "rounded-lg bg-green-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
                      : "rounded-lg bg-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 disabled:opacity-50"
                  }
                >
                  {p.enabled ? "Attivo" : "Disattivo"}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="rounded-lg border border-neutral-300 px-3 py-1 text-xs font-medium hover:bg-neutral-50"
                >
                  Modifica
                </button>
                <button
                  type="button"
                  onClick={() => void remove(p.name)}
                  disabled={busy}
                  className="rounded-lg border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Elimina
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="max-w-3xl rounded-xl border border-neutral-200 bg-neutral-50 p-5">
        <h2 className="mb-4 text-lg font-bold text-[#1a3a5c]">
          {editingName ? `Modifica «${editingName}»` : "Nuovo provider"}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label="Nome (id univoco, lowercase)"
            value={form.name}
            onChange={(v) => set({ name: v })}
            placeholder="es. groq"
            disabled={editingName !== null}
          />
          <Field
            label="Base URL"
            value={form.baseUrl}
            onChange={(v) => set({ baseUrl: v })}
            placeholder="https://api.groq.com/openai"
          />
          <Field
            label="Model (testo)"
            value={form.model}
            onChange={(v) => set({ model: v })}
            placeholder="llama-3.3-70b-versatile"
          />
          <Field
            label="OCR/vision model (opzionale)"
            value={form.ocrModel}
            onChange={(v) => set({ ocrModel: v })}
            placeholder="lascia vuoto = usa il model testo"
          />
          <Field
            label="Embedding model (opzionale)"
            value={form.embeddingModel}
            onChange={(v) => set({ embeddingModel: v })}
            placeholder="vuoto = no embeddings"
          />
          <Field
            label="Chat completions path"
            value={form.chatCompletionsPath}
            onChange={(v) => set({ chatCompletionsPath: v })}
            placeholder="/v1/chat/completions"
          />
          <Field
            label={editingName ? "API key (vuoto = invariata)" : "API key"}
            value={form.apiKey}
            onChange={(v) => set({ apiKey: v })}
            type="password"
            placeholder="sk-…"
          />
          <label className="flex items-center gap-2 self-end text-sm">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => set({ enabled: e.target.checked })}
              className="h-4 w-4 accent-[#1a3a5c]"
            />{" "}
            <span>Abilitato</span>
          </label>
        </div>

        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className="rounded-lg bg-[#1a3a5c] px-4 py-2 text-sm font-medium text-white hover:bg-[#16314e] disabled:opacity-50"
          >
            {busy ? "Salvataggio…" : editingName ? "Aggiorna" : "Crea provider"}
          </button>
          {editingName && (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium hover:bg-white"
            >
              Annulla
            </button>
          )}
        </div>
      </section>
    </main>
  );
}
