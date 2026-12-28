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
  const [elenco, setElenco] = useState("");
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

  /** Cerca e legge il feed; restituisce l'indirizzo trovato, oppure null. */
  async function cerca(indirizzo: string): Promise<{ url: string; notizie: number; titolo: string } | string> {
    const r = await fetch(`${BASE}/prova?url=${encodeURIComponent(indirizzo)}`, { cache: "no-store" });
    if (!r.ok) return await messaggioDi(r);
    const p = (await r.json()) as { url: string; notizie: number; primoTitolo: string | null };
    if (p.notizie === 0) return "L'indirizzo risponde ma non contiene notizie.";
    return { url: p.url, notizie: p.notizie, titolo: p.primoTitolo ?? "" };
  }

  async function prova(indirizzo: string) {
    setErrore(null);
    setAvviso(null);
    setInCorso(true);
    try {
      const esito = await cerca(indirizzo);
      if (typeof esito === "string") setErrore(esito);
      else setAvviso(`Feed valido: ${esito.notizie} notizie. La più recente: «${esito.titolo}»`);
    } finally {
      setInCorso(false);
    }
  }

  async function aggiungi() {
    const n = nome.trim();
    const u = url.trim();
    if (!n || !u) return;
    setErrore(null);
    setAvviso(null);
    setInCorso(true);
    try {
      // Si aggiunge solo un feed che risponde: basta anche l'indirizzo del sito, il feed si cerca da sé.
      const esito = await cerca(u);
      if (typeof esito === "string") {
        setErrore(esito);
        return;
      }
      if (fonti.some((f) => f.url === esito.url)) {
        setErrore("Questa testata è già in elenco.");
        return;
      }
      cambia([...fonti, { nome: n, url: esito.url, locale }]);
      setAvviso(`Aggiunta ${n}: ${esito.notizie} notizie nel feed. Ricorda di salvare l'elenco.`);
      setNome("");
      setUrl("");
      setLocale(true);
    } finally {
      setInCorso(false);
    }
  }

  /** Più testate insieme: una per riga, "Nome|indirizzo"; asterisco davanti al nome = non locale. */
  async function aggiungiElenco() {
    const righe = elenco.split("\n").map((r) => r.trim()).filter((r) => r.includes("|"));
    if (righe.length === 0) return;
    setErrore(null);
    setAvviso(null);
    setInCorso(true);
    const nuove = [...fonti];
    const fallite: string[] = [];
    try {
      for (const riga of righe) {
        const grezzo = riga.slice(0, riga.indexOf("|")).trim();
        const indirizzo = riga.slice(riga.indexOf("|") + 1).trim();
        const nonLocale = grezzo.startsWith("*");
        const n = nonLocale ? grezzo.slice(1).trim() : grezzo;
        setAvviso(`Cerco il feed di ${n}…`);
        const esito = await cerca(indirizzo);
        if (typeof esito === "string") fallite.push(n);
        else if (!nuove.some((f) => f.url === esito.url)) nuove.push({ nome: n, url: esito.url, locale: !nonLocale });
      }
      cambia(nuove);
      setElenco("");
      setAvviso(`Trovate ${nuove.length - fonti.length} testate su ${righe.length}. Ricorda di salvare l'elenco.`);
      if (fallite.length > 0) setErrore(`Feed non trovato per: ${fallite.join(", ")}.`);
    } finally {
      setInCorso(false);
    }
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
          Indirizzo del sito o del feed RSS
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.testata.it/"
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

      <details className="mt-4">
        <summary className="cursor-pointer text-xs font-semibold text-neutral-600">Aggiungi più testate insieme</summary>
        <textarea
          value={elenco}
          onChange={(e) => setElenco(e.target.value)}
          rows={6}
          placeholder={"Una per riga: Nome|indirizzo del sito\nAsterisco davanti al nome per una testata non locale"}
          className={`${CAMPO} mt-2 w-full font-mono text-xs`}
        />
        <button type="button" disabled={inCorso || !elenco.trim()} onClick={aggiungiElenco}
          className="mt-2 px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] text-sm font-semibold disabled:opacity-50">
          {inCorso ? "Ricerca in corso…" : "Cerca i feed e aggiungi"}
        </button>
      </details>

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
