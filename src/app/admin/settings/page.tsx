"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api, type AppSettingView } from "@/lib/api";

/**
 * Pagina admin /admin/settings.
 *
 * Gestione delle impostazioni operative migrate dall'env (notifiche,
 * monitoraggio WhatsApp, ecc.). Backend: GET/PUT/DELETE /api/admin/settings.
 * I segreti sono mascherati (mai restituiti in chiaro); le voci critiche
 * richiedono conferma esplicita prima del salvataggio.
 */

const CATEGORY_LABELS: Readonly<Record<string, string>> = {
  NOTIFICATIONS: "Notifiche",
  WHATSAPP_MONITORING: "Monitoraggio WhatsApp",
  SOCIAL: "Social",
  AI: "AI",
  GENERAL: "Generale",
};

function SettingRow({
  setting,
  onSave,
  onReset,
  busy,
}: Readonly<{
  setting: AppSettingView;
  onSave: (key: string, value: string, critical: boolean) => void;
  onReset: (key: string) => void;
  busy: boolean;
}>) {
  const [draft, setDraft] = useState<string>(setting.value ?? "");

  useEffect(() => {
    setDraft(setting.value ?? "");
  }, [setting.value]);

  const meta = (
    <span className="ml-2 text-xs text-neutral-400">
      {setting.overridden ? "override DB" : "da env/default"}
      {setting.updatedBy ? ` · ${setting.updatedBy}` : ""}
    </span>
  );

  if (setting.type === "BOOLEAN") {
    const on = (setting.value ?? "false").toLowerCase() === "true";
    return (
      <li className="flex flex-wrap items-center gap-3 rounded-lg border border-neutral-200 bg-white px-3 py-2.5">
        <span className="font-medium text-neutral-800">{setting.label}</span>
        {setting.critical && (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-700">critico</span>
        )}
        <span className="flex-1" />
        {meta}
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(setting.key, on ? "false" : "true", setting.critical)}
          className={
            on
              ? "rounded-lg bg-green-600 px-3 py-1 text-xs font-medium text-white disabled:opacity-50"
              : "rounded-lg bg-neutral-300 px-3 py-1 text-xs font-medium text-neutral-700 disabled:opacity-50"
          }
        >
          {on ? "Attivo" : "Disattivo"}
        </button>
      </li>
    );
  }

  return (
    <li className="rounded-lg border border-neutral-200 bg-white px-3 py-2.5">
      <div className="mb-1 flex flex-wrap items-center gap-2">
        <span className="font-medium text-neutral-800">{setting.label}</span>
        {setting.critical && (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-700">critico</span>
        )}
        {setting.secret && (
          <span
            className={
              setting.secretSet
                ? "rounded bg-green-100 px-2 py-0.5 text-xs text-green-700"
                : "rounded bg-neutral-100 px-2 py-0.5 text-xs text-neutral-500"
            }
          >
            {setting.secretSet ? "impostato" : "non impostato"}
          </span>
        )}
        {meta}
      </div>
      <div className="flex items-center gap-2">
        <input
          type={setting.secret ? "password" : "text"}
          value={draft}
          disabled={busy}
          placeholder={
            setting.secret
              ? "lascia vuoto per mantenere"
              : setting.type === "CSV"
                ? "valori separati da virgola"
                : ""
          }
          onChange={(e) => setDraft(e.target.value)}
          className="flex-1 rounded-lg border border-neutral-300 px-3 py-2 text-sm"
        />
        <button
          type="button"
          disabled={busy}
          onClick={() => onSave(setting.key, draft, setting.critical)}
          className="rounded-lg bg-[#1a3a5c] px-3 py-2 text-sm font-medium text-white hover:bg-[#16314e] disabled:opacity-50"
        >
          Salva
        </button>
        {setting.overridden && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onReset(setting.key)}
            className="rounded-lg border border-neutral-300 px-3 py-2 text-sm hover:bg-neutral-50 disabled:opacity-50"
          >
            Reset
          </button>
        )}
      </div>
    </li>
  );
}

export default function AdminSettingsPage() {
  const [items, setItems] = useState<AppSettingView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await api.settings.list());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di caricamento");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const byCategory = useMemo(() => {
    const map = new Map<string, AppSettingView[]>();
    for (const s of items) {
      const list = map.get(s.category) ?? [];
      list.push(s);
      map.set(s.category, list);
    }
    return map;
  }, [items]);

  const save = async (key: string, value: string, critical: boolean) => {
    if (critical) {
      const ok = window.confirm(
        "Questa impostazione è critica e ha impatto immediato. Confermi la modifica?",
      );
      if (!ok) return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await api.settings.update(key, value, critical);
      setMessage("Salvato ✓");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di salvataggio");
    } finally {
      setBusy(false);
    }
  };

  const reset = async (key: string) => {
    setBusy(true);
    setError(null);
    try {
      await api.settings.reset(key);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Errore di reset");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="px-4 py-8 sm:px-6">
      <header className="mb-8 max-w-3xl">
        <h1 className="text-2xl font-extrabold text-[#1a3a5c]">Impostazioni</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Configurazioni operative gestite da qui invece che dall&apos;env. I
          valori senza override usano env/default; i segreti sono cifrati e
          mascherati; le voci critiche richiedono conferma.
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

      {loading ? (
        <p className="text-sm text-neutral-500">Caricamento…</p>
      ) : (
        Array.from(byCategory.entries()).map(([category, settings]) => (
          <section key={category} className="mb-8 max-w-3xl">
            <h2 className="mb-3 text-lg font-bold text-[#1a3a5c]">
              {CATEGORY_LABELS[category] ?? category}
            </h2>
            <ul className="flex flex-col gap-2">
              {settings.map((s) => (
                <SettingRow
                  key={s.key}
                  setting={s}
                  onSave={save}
                  onReset={reset}
                  busy={busy}
                />
              ))}
            </ul>
          </section>
        ))
      )}
    </main>
  );
}
