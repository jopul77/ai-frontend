"use client";

import { useCallback, useEffect, useState } from "react";
import { TestateRassegna } from "@/components/admin/TestateRassegna";

/**
 * Rassegna stampa: le notizie raccolte dalle testate, da pubblicare con un
 * commento oppure scartare.
 */

type StatoVoce = "NUOVA" | "PUBBLICATA" | "SCARTATA";
type Visibilita = "PUBBLICA" | "REGISTRATI";

interface Voce {
  id: string;
  fonte: string;
  titolo: string;
  url: string;
  sommario: string | null;
  pubblicata: string | number | null;
  stato: StatoVoce;
  commento: string | null;
  visibilita: Visibilita | null;
}

interface StatoRaccolta {
  inCorso: boolean;
  ultimoEsito: { quando: string; fontiLette: number; vociLette: number; vociNuove: number; errori: string[] } | null;
}

const BASE = "/api/cms/admin/rassegna";
const SCHEDE: { stato: StatoVoce; etichetta: string }[] = [
  { stato: "NUOVA", etichetta: "Da decidere" },
  { stato: "PUBBLICATA", etichetta: "Pubblicate" },
  { stato: "SCARTATA", etichetta: "Scartate" },
];

function quando(v: Voce["pubblicata"]): string {
  if (v === null || v === undefined) return "";
  const d = typeof v === "number" ? new Date(v * 1000) : new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("it-IT", { dateStyle: "medium", timeStyle: "short" });
}

async function messaggioDi(r: Response): Promise<string> {
  const testo = await r.text().catch(() => "");
  try {
    const j = JSON.parse(testo) as { message?: string; detail?: string; error?: string };
    return j.message || j.detail || j.error || `Errore ${r.status}`;
  } catch {
    return testo.slice(0, 300) || `Errore ${r.status}`;
  }
}

function Riga({ voce, onFatto }: Readonly<{ voce: Voce; onFatto: () => void }>) {
  const [commento, setCommento] = useState(voce.commento ?? "");
  const [visibilita, setVisibilita] = useState<Visibilita>(voce.visibilita ?? "PUBBLICA");
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, setInCorso] = useState(false);

  async function invia(azione: "pubblica" | "scarta" | "ripristina") {
    setErrore(null);
    setInCorso(true);
    try {
      const r = await fetch(`${BASE}/${voce.id}/${azione}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: azione === "pubblica" ? JSON.stringify({ commento, visibilita }) : undefined,
      });
      if (!r.ok) setErrore(await messaggioDi(r));
      else onFatto();
    } finally {
      setInCorso(false);
    }
  }

  return (
    <li className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
      <div>
        <p className="text-xs text-neutral-500">{[voce.fonte, quando(voce.pubblicata)].filter(Boolean).join(" · ")}</p>
        <a href={voce.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#1a3a5c] hover:underline">
          {voce.titolo}
        </a>
        {voce.sommario && <p className="text-sm text-neutral-600 mt-1">{voce.sommario}</p>}
      </div>
      {voce.stato !== "SCARTATA" && (
        <label className="block text-xs font-semibold text-neutral-600">
          Commento (facoltativo)
          <textarea
            value={commento}
            onChange={(e) => setCommento(e.target.value)}
            rows={2}
            className="mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal"
          />
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {voce.stato !== "SCARTATA" && (
          <>
            <select
              value={visibilita}
              onChange={(e) => setVisibilita(e.target.value as Visibilita)}
              aria-label="A chi è visibile"
              className="rounded-lg border border-neutral-300 px-2 py-2 text-sm"
            >
              <option value="PUBBLICA">Visibile a tutti</option>
              <option value="REGISTRATI">Solo iscritti</option>
            </select>
            <button type="button" disabled={inCorso} onClick={() => invia("pubblica")}
              className="px-4 py-2 rounded-lg bg-[#1a3a5c] text-white text-sm font-semibold disabled:opacity-50">
              {voce.stato === "PUBBLICATA" ? "Aggiorna" : "Pubblica"}
            </button>
          </>
        )}
        {voce.stato === "NUOVA" && (
          <button type="button" disabled={inCorso} onClick={() => invia("scarta")}
            className="px-4 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-700 disabled:opacity-50">
            Scarta
          </button>
        )}
        {voce.stato !== "NUOVA" && (
          <button type="button" disabled={inCorso} onClick={() => invia("ripristina")}
            className="px-4 py-2 rounded-lg text-sm text-neutral-600 underline disabled:opacity-50">
            Riporta fra quelle da decidere
          </button>
        )}
      </div>
      {errore && <p className="text-sm text-red-600" role="alert">{errore}</p>}
    </li>
  );
}

/** Quante notizie si caricano per volta. */
const PASSO = 50;

/** Giorno del calendario locale, nel formato dei campi data. */
function giornoLocale(d: Date): string {
  const due = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}

export default function AdminRassegnaPage() {
  const [scheda, setScheda] = useState<StatoVoce>("NUOVA");
  const [voci, setVoci] = useState<Voce[]>([]);
  const [totale, setTotale] = useState(0);
  const [raccolta, setRaccolta] = useState<StatoRaccolta | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [quante, setQuante] = useState(PASSO);
  const [testata, setTestata] = useState("");
  const [dal, setDal] = useState("");
  const [al, setAl] = useState("");
  const [testate, setTestate] = useState<string[]>([]);
  /** Dopo quanti giorni le notizie mai pubblicate vengono cancellate; nullo finché non si sa. */
  const [conserva, setConserva] = useState<number | null>(null);

  useEffect(() => {
    fetch(`${BASE}/pulizia`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { conservaGiorni?: number } | null) => setConserva(p?.conservaGiorni ?? null))
      .catch(() => setConserva(null));
  }, []);
  const filtrata = testata !== "" || dal !== "" || al !== "";

  useEffect(() => {
    fetch(`${BASE}/fonti`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((f: Array<{ nome?: string }>) => setTestate(f.map((x) => x.nome ?? "").filter(Boolean)))
      .catch(() => setTestate([]));
  }, []);

  const carica = useCallback(async () => {
    try {
      const filtri = new URLSearchParams({ stato: scheda, size: String(quante) });
      if (testata) filtri.set("fonte", testata);
      if (dal) filtri.set("dal", dal);
      if (al) filtri.set("al", al);
      const [r, s] = await Promise.all([
        fetch(`${BASE}?${filtri.toString()}`, { cache: "no-store" }),
        fetch(`${BASE}/sync`, { cache: "no-store" }),
      ]);
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return;
      }
      const dati = (await r.json()) as { content?: Voce[]; page?: { totalElements?: number } };
      setVoci(dati.content ?? []);
      setTotale(dati.page?.totalElements ?? dati.content?.length ?? 0);
      if (s.ok) setRaccolta((await s.json()) as StatoRaccolta);
      setErrore(null);
    } catch {
      setErrore("Backend non raggiungibile.");
    }
  }, [scheda, quante, testata, dal, al]);

  useEffect(() => {
    carica();
  }, [carica]);

  useEffect(() => {
    if (!raccolta?.inCorso) return;
    const t = window.setInterval(carica, 5000);
    return () => window.clearInterval(t);
  }, [raccolta?.inCorso, carica]);

  async function raccogli() {
    setErrore(null);
    const r = await fetch(`${BASE}/sync`, { method: "POST" });
    if (!r.ok && r.status !== 202) setErrore(await messaggioDi(r));
    carica();
  }

  const esito = raccolta?.ultimoEsito ?? null;

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1a3a5c]">Rassegna stampa</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Notizie raccolte dalle testate. Quelle che pubblichi diventano News del sito, con il tuo commento.
          </p>
        </div>
        <button type="button" disabled={raccolta?.inCorso} onClick={raccogli}
          className="px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] text-sm font-semibold disabled:opacity-50">
          {raccolta?.inCorso ? "Raccolta in corso…" : "Raccogli ora"}
        </button>
      </div>

      {esito && (
        <p className="text-xs text-neutral-500" role="status">
          Ultima raccolta {new Date(esito.quando).toLocaleString("it-IT")}: {esito.fontiLette} testate lette,{" "}
          {esito.vociNuove} notizie nuove{esito.errori.length > 0 ? ` · non lette: ${esito.errori.join(" · ")}` : ""}.
        </p>
      )}
      {errore && <p className="text-sm text-red-600" role="alert">{errore}</p>}
      {conserva !== null && conserva > 0 && (
        <p className="text-xs text-neutral-500">
          Le notizie da decidere o scartate vengono cancellate da sole dopo {conserva} giorni. Quelle pubblicate restano sempre.
        </p>
      )}

      <TestateRassegna />

      <div className="flex gap-2" role="tablist">
        {SCHEDE.map((s) => (
          <button key={s.stato} type="button" role="tab" aria-selected={scheda === s.stato}
            onClick={() => { setQuante(PASSO); setScheda(s.stato); }}
            className={`px-4 py-2 rounded-full text-sm font-semibold ${scheda === s.stato ? "bg-[#1a3a5c] text-white" : "bg-white border border-neutral-300 text-neutral-700"}`}>
            {s.etichetta}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <label className="text-xs font-semibold text-neutral-600">
          Testata
          <select value={testata} onChange={(e) => { setQuante(PASSO); setTestata(e.target.value); }}
            className="mt-1 block rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal text-neutral-800">
            <option value="">Tutte</option>
            {testate.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </label>
        <label className="text-xs font-semibold text-neutral-600">
          Dal giorno
          <input type="date" value={dal} max={al || undefined} onChange={(e) => { setQuante(PASSO); setDal(e.target.value); }}
            className="mt-1 block rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal text-neutral-800" />
        </label>
        <label className="text-xs font-semibold text-neutral-600">
          Al giorno
          <input type="date" value={al} min={dal || undefined} onChange={(e) => { setQuante(PASSO); setAl(e.target.value); }}
            className="mt-1 block rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal text-neutral-800" />
        </label>
        <button type="button" onClick={() => { const oggi = giornoLocale(new Date()); setQuante(PASSO); setDal(oggi); setAl(oggi); }}
          className="rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-700 hover:bg-neutral-50">
          Solo oggi
        </button>
        {filtrata && (
          <button type="button" onClick={() => { setQuante(PASSO); setTestata(""); setDal(""); setAl(""); }}
            className="px-1 py-2 text-sm text-neutral-600 underline">
            Togli i filtri
          </button>
        )}
      </div>

      {voci.length === 0 ? (
        <p className="text-sm text-neutral-500">{filtrata ? "Nessuna notizia con questi filtri." : "Nessuna notizia in questo elenco."}</p>
      ) : (
        <>
          <p className="text-xs text-neutral-500">{totale} notizie{totale > voci.length ? `, mostrate le prime ${voci.length}` : ""}</p>
          <ul className="space-y-3">
            {voci.map((v) => <Riga key={v.id} voce={v} onFatto={carica} />)}
          </ul>
          {totale > voci.length && (
            <button type="button" onClick={() => setQuante((n) => n + PASSO)}
              className="w-full rounded-lg border border-neutral-300 py-2 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50">
              Mostra altre {Math.min(PASSO, totale - voci.length)} (ne restano {totale - voci.length})
            </button>
          )}
        </>
      )}
    </div>
  );
}
