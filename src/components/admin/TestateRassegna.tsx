"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Testate della rassegna stampa: si aggiungono, si tolgono e si provano da
 * qui. "Locale" = si tengono tutte le notizie; altrimenti solo quelle che
 * contengono le parole chiave del sito.
 */

interface Fonte {
  nome: string;
  url: string;
  locale: boolean;
}

const BASE = "/api/cms/admin/rassegna/fonti";
const CAMPO = "rounded-lg border border-neutral-300 px-3 py-2 text-sm";

async function messaggioDi(r: Response): Promise<string> {
  const testo = await r.text().catch(() => "");
  try {
    const j = JSON.parse(testo) as { message?: string; detail?: string; error?: string };
    return j.message || j.detail || j.error || `Errore ${r.status}`;
  } catch {
    return testo.slice(0, 300) || `Errore ${r.status}`;
  }
}

export function TestateRassegna() {
  const [fonti, setFonti] = useState<Fonte[]>([]);
  const [modificato, setModificato] = useState(false);
  const [nome, setNome] = useState("");
  const [url, setUrl] = useState("");
  const [locale, setLocale] = useState(true);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, setInCorso] = useState(false);

  const carica = useCallback(async () => {
    try {
      const r = await fetch(BASE, { cache: "no-store" });
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return;
      }
      setFonti((await r.json()) as Fonte[]);
      setModificato(false);
    } catch {
      setErrore("Backend non raggiungibile.");
    }
  }, []);

  useEffect(() => {
    carica();
  }, [carica]);

  function cambia(nuove: Fonte[]) {
    setFonti(nuove);
    setModificato(true);
    setAvviso(null);
  }

  async function prova(indirizzo: string) {
    setErrore(null);
    setAvviso(null);
    setInCorso(true);
    try {
      const r = await fetch(`${BASE}/prova?url=${encodeURIComponent(indirizzo)}`, { cache: "no-store" });
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return false;
      }
      const p = (await r.json()) as { notizie: number; primoTitolo: string | null };
      if (p.notizie === 0) {
        setErrore("L'indirizzo risponde ma non contiene notizie: non sembra un feed.");
        return false;
      }
      setAvviso(`Feed valido: ${p.notizie} notizie. La più recente: «${p.primoTitolo ?? ""}»`);
      return true;
    } finally {
      setInCorso(false);
    }
  }

  async function aggiungi() {
    const n = nome.trim();
    const u = url.trim();
    if (!n || !u) return;
    if (fonti.some((f) => f.url === u)) {
      setErrore("Questa testata è già in elenco.");
      return;
    }
    // Si aggiunge solo un feed che risponde: evita testate che non porterebbero mai nulla.
    if (!(await prova(u))) return;
    cambia([...fonti, { nome: n, url: u, locale }]);
    setNome("");
    setUrl("");
    setLocale(true);
  }

  async function salva() {
    setErrore(null);
    setAvviso(null);
    setInCorso(true);
    try {
      const r = await fetch(BASE, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fonti),
      });
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return;
      }
      setFonti((await r.json()) as Fonte[]);
      setModificato(false);
      setAvviso("Elenco salvato: vale dalla prossima raccolta.");
    } finally {
      setInCorso(false);
    }
  }

  return (
    <details className="bg-white rounded-xl border border-neutral-200 p-4">
      <summary className="cursor-pointer font-semibold text-[#1a3a5c]">
        Testate ({fonti.length}){modificato ? " · modifiche non salvate" : ""}
      </summary>

      <ul className="mt-4 divide-y divide-neutral-100">
        {fonti.map((f, i) => (
          <li key={f.url} className="py-2 flex flex-wrap items-center gap-3 text-sm">
            <span className="font-semibold text-neutral-800 min-w-40">{f.nome}</span>
            <span className="flex-1 min-w-0 truncate text-neutral-500 font-mono text-xs">{f.url}</span>
            <label className="flex items-center gap-1 text-xs text-neutral-600">
              <input
                type="checkbox"
                checked={f.locale}
                onChange={(e) => cambia(fonti.map((x, j) => (j === i ? { ...x, locale: e.target.checked } : x)))}
              />
              locale
            </label>
            <button type="button" disabled={inCorso} onClick={() => prova(f.url)} className="text-xs text-[#1a3a5c] underline">
              Prova
            </button>
            <button type="button" onClick={() => cambia(fonti.filter((_, j) => j !== i))}
              className="text-xs text-red-600 underline" aria-label={`Togli ${f.nome}`}>
              Togli
            </button>
          </li>
        ))}
        {fonti.length === 0 && <li className="py-2 text-sm text-neutral-500">Nessuna testata: aggiungine una qui sotto.</li>}
      </ul>

      <div className="mt-4 flex flex-wrap items-end gap-2">
        <label className="text-xs font-semibold text-neutral-600">
          Nome
          <input value={nome} onChange={(e) => setNome(e.target.value)} className={`${CAMPO} block mt-1 w-48`} />
        </label>
        <label className="text-xs font-semibold text-neutral-600 flex-1 min-w-60">
          Indirizzo del feed RSS
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…/feed/"
            className={`${CAMPO} block mt-1 w-full`} />
        </label>
        <label className="flex items-center gap-1 text-xs text-neutral-600 pb-2">
          <input type="checkbox" checked={locale} onChange={(e) => setLocale(e.target.checked)} />
          locale
        </label>
        <button type="button" disabled={inCorso || !nome.trim() || !url.trim()} onClick={aggiungi}
          className="px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] text-sm font-semibold disabled:opacity-50">
          Prova e aggiungi
        </button>
      </div>

      <p className="mt-3 text-xs text-neutral-500">
        Testata locale: si raccolgono tutte le notizie. Non locale: solo quelle che nominano la città.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" disabled={inCorso || !modificato} onClick={salva}
          className="px-4 py-2 rounded-lg bg-[#1a3a5c] text-white text-sm font-semibold disabled:opacity-50">
          Salva elenco
        </button>
        {modificato && (
          <button type="button" onClick={carica} className="text-sm text-neutral-600 underline">Annulla le modifiche</button>
        )}
      </div>
      {avviso && <p className="mt-3 text-sm text-neutral-700" role="status">{avviso}</p>}
      {errore && <p className="mt-3 text-sm text-red-600" role="alert">{errore}</p>}
    </details>
  );
}
