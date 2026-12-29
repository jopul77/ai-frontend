"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Interventi estratti dalle sedute: titolo, descrizione e citazione proposti
 * dall'IA si correggono qui. La correzione, con la nota che la spiega, viene
 * passata all'IA come esempio per le sintesi successive.
 */

interface Sintesi {
  titolo: string;
  descrizione: string;
  citazione: string | null;
  titoloIa: string | null;
  descrizioneIa: string | null;
  nota: string | null;
}

interface Frammento {
  id: string;
  sedutaData: string | number[] | null;
  puntoOdg: string | null;
  testo: string | null;
  linkUrl: string | null;
  stato: "PROPOSTO" | "APPROVATO" | "SCARTATO";
  daVerificare: boolean;
  /** Attività del sito a cui l'intervento è collegato. */
  eventoId: string | null;
  sintesi: Sintesi | null;
}

const BASE = "/api/cms/admin/frammenti-seduta";

function giorno(v: Frammento["sedutaData"]): string {
  if (!v) return "";
  const iso = Array.isArray(v) ? `${v[0]}-${String(v[1]).padStart(2, "0")}-${String(v[2]).padStart(2, "0")}` : v;
  const d = new Date(`${iso}T12:00:00`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });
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

const CAMPO = "mt-1 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm font-normal";

/** Attività della stessa seduta, su un punto uguale o quasi, a cui l'intervento può essere unito. */
interface Simile {
  eventoId: string;
  titolo: string;
}

function Scheda({ f, simile, onFatto }: Readonly<{ f: Frammento; simile?: Simile; onFatto: () => void }>) {
  /** Unire è la proposta: chi rivede può togliere la spunta e tenere l'intervento a sé. */
  const [unisci, setUnisci] = useState(true);
  const [titolo, setTitolo] = useState(f.sintesi?.titolo ?? "");
  const [descrizione, setDescrizione] = useState(f.sintesi?.descrizione ?? "");
  const [citazione, setCitazione] = useState(f.sintesi?.citazione ?? "");
  const [nota, setNota] = useState(f.sintesi?.nota ?? "");
  const [avviso, setAvviso] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  /** Cosa sta succedendo in questo momento, in parole; nullo se non c'è nulla in corso. */
  const [attesa, setAttesa] = useState<string | null>(null);
  const inCorso = attesa !== null;

  // Quando arriva una sintesi nuova (proposta dell'IA o correzione salvata) i campi si riallineano.
  const impronta = `${f.sintesi?.titolo ?? ""}|${f.sintesi?.descrizione ?? ""}|${f.sintesi?.citazione ?? ""}|${f.sintesi?.nota ?? ""}`;
  useEffect(() => {
    setTitolo(f.sintesi?.titolo ?? "");
    setDescrizione(f.sintesi?.descrizione ?? "");
    setCitazione(f.sintesi?.citazione ?? "");
    setNota(f.sintesi?.nota ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [impronta]);

  /** I campi sono stati toccati e non ancora salvati. */
  const modificato = `${titolo}|${descrizione}|${citazione}|${nota}` !== impronta;
  const corpoCorrezione = () => ({
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ titolo, descrizione, citazione, nota }),
  });

  /**
   * Chiama il backend e dice com'è andata. Con salvaPrima, se ci sono correzioni non salvate
   * le salva prima: così approvando va sul sito il testo che si ha davanti, non quello di prima.
   */
  async function chiama(percorso: string, init: RequestInit, fatto: string, durante: string, salvaPrima = false) {
    setErrore(null);
    setAvviso(null);
    setAttesa(salvaPrima && modificato ? "Salvo la correzione…" : durante);
    try {
      if (salvaPrima && modificato) {
        const s = await fetch(`${BASE}/${f.id}/sintesi`, corpoCorrezione());
        if (!s.ok) {
          setErrore(`Correzione non salvata, quindi non ho proseguito. ${await messaggioDi(s)}`);
          return;
        }
        setAttesa(durante);
      }
      const r = await fetch(`${BASE}/${f.id}/${percorso}`, init);
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return;
      }
      setAvviso(fatto);
      onFatto();
    } catch {
      setErrore("Il backend non ha risposto: riprova.");
    } finally {
      setAttesa(null);
    }
  }

  const salva = () => chiama("sintesi", corpoCorrezione(), "Correzione salvata.", "Salvo la correzione…");
  const daApprovare = f.stato !== "APPROVATO" || !f.eventoId;
  const PIENO = "px-4 py-2 rounded-lg bg-[#1a3a5c] text-white text-sm font-semibold disabled:opacity-50";
  const CONTORNO = "px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] text-sm font-semibold disabled:opacity-50";

  return (
    <li className="bg-white rounded-xl border border-neutral-200 p-4 space-y-3">
      <p className="text-xs text-neutral-500">
        {giorno(f.sedutaData)} ·{" "}
        {f.stato === "SCARTATO" ? "scartato" : f.stato === "APPROVATO" && f.eventoId ? "in Attività" : f.stato === "APPROVATO" ? "approvato, non ancora in Attività" : "da approvare"}
        {f.daVerificare ? " · trascrizione scarsa, da verificare" : ""}
        {f.sintesi?.titoloIa || f.sintesi?.descrizioneIa ? " · corretto a mano" : ""}
      </p>
      {f.puntoOdg && <p className="text-xs text-neutral-600">{f.puntoOdg}</p>}

      <label className="block text-xs font-semibold text-neutral-600">
        Titolo
        <input value={titolo} onChange={(e) => setTitolo(e.target.value)} className={CAMPO} />
      </label>
      <label className="block text-xs font-semibold text-neutral-600">
        Descrizione
        <textarea value={descrizione} onChange={(e) => setDescrizione(e.target.value)} rows={2} className={CAMPO} />
      </label>
      <label className="block text-xs font-semibold text-neutral-600">
        Citazione (parole dell&apos;intervento: puoi correggere gli errori della trascrizione, non cambiare ciò che è stato detto)
        <textarea value={citazione} onChange={(e) => setCitazione(e.target.value)} rows={2} className={CAMPO} />
      </label>
      <label className="block text-xs font-semibold text-neutral-600">
        Indicazione per l&apos;IA: perché l&apos;hai corretto (facoltativa)
        <input value={nota} onChange={(e) => setNota(e.target.value)} className={CAMPO}
          placeholder="Es. il titolo deve dire la richiesta, non il tipo di atto" />
      </label>

      {f.testo && (
        <details className="text-sm text-neutral-700">
          <summary className="cursor-pointer text-xs font-semibold text-neutral-600">Trascrizione automatica</summary>
          <p className="mt-2 whitespace-pre-wrap">{f.testo}</p>
        </details>
      )}

      {simile && (
        <div className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-sm text-sky-900">
          {f.stato === "APPROVATO" && f.eventoId ? (
            <p>
              Nella stessa seduta c&apos;è un&apos;altra attività sullo stesso argomento: <strong>«{simile.titolo}»</strong>.
              Puoi unirle con il pulsante qui sotto oppure lasciarle separate.
            </p>
          ) : (
            <label className="flex items-start gap-2 cursor-pointer">
              <input type="checkbox" checked={unisci} onChange={(e) => setUnisci(e.target.checked)} className="mt-1" />
              <span>
                Unisci all&apos;attività della stessa seduta <strong>«{simile.titolo}»</strong>.
                Togli la spunta per farne un&apos;attività a sé.
              </span>
            </label>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {/* Il passo principale viene per primo e pieno: approvare finché c'è da approvare, poi salvare. */}
        {daApprovare && (
          <button type="button" disabled={inCorso || !titolo.trim() || !descrizione.trim()}
            onClick={() => chiama(
              simile && unisci ? `approva?eventoId=${encodeURIComponent(simile.eventoId)}` : "approva?unisci=false",
              { method: "PUT" },
              simile && unisci ? `Approvato e unito all'attività «${simile.titolo}».` : "Approvato: ora è fra le Attività.",
              "Porto l'intervento fra le Attività…", true)}
            className={PIENO}>
            {modificato ? "Salva e " : ""}{simile && unisci ? (modificato ? "approva e unisci" : "Approva e unisci") : modificato ? "porta in Attività" : "Approva e porta in Attività"}
          </button>
        )}
        <button type="button" disabled={inCorso || !modificato || !titolo.trim() || !descrizione.trim()} onClick={salva}
          className={daApprovare ? CONTORNO : PIENO}>
          Salva correzione
        </button>
        <button type="button" disabled={inCorso}
          onClick={() => {
            if (modificato && !confirm("Hai correzioni non salvate: la nuova proposta dell'IA le sostituisce. Procedo?")) return;
            chiama("sintesi/rigenera", { method: "POST" },
              "Proposta pronta: titolo, descrizione e citazione sono stati compilati qui sopra.",
              "L'IA sta scrivendo la proposta: può volerci fino a un minuto…");
          }}
          className="px-4 py-2 rounded-lg border border-neutral-300 text-sm text-neutral-700 disabled:opacity-50">
          Nuova proposta dell&apos;IA
        </button>
        {modificato && !inCorso && <span className="non-salvato" role="status">Correzioni non salvate</span>}
        {f.stato === "APPROVATO" && f.eventoId && simile && (
          <button type="button" disabled={inCorso}
            onClick={() => chiama(`approva?eventoId=${encodeURIComponent(simile.eventoId)}`, { method: "PUT" },
              `Unito all'attività «${simile.titolo}».`, "Unisco le due attività…")}
            className="px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] text-sm font-semibold disabled:opacity-50">
            Unisci all&apos;altra attività
          </button>
        )}
        {f.stato !== "SCARTATO" && (
          <button type="button" disabled={inCorso} onClick={() => chiama("scarta", { method: "PUT" }, "Scartato.", "Scarto l'intervento…")}
            className="px-4 py-2 rounded-lg text-sm text-neutral-600 underline disabled:opacity-50">
            Scarta
          </button>
        )}
        {f.linkUrl && (
          <a href={f.linkUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-[#1a3a5c] underline ml-auto">
            Guarda il video ↗
          </a>
        )}
      </div>
      {attesa && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-sm text-amber-800" role="status">
          <span className="inline-block h-4 w-4 rounded-full border-2 border-amber-600 border-t-transparent animate-spin" aria-hidden="true" />
          {attesa}
        </p>
      )}
      {avviso && !attesa && (
        <p className="rounded-lg bg-green-50 border border-green-200 px-3 py-2 text-sm text-green-800" role="status">✓ {avviso}</p>
      )}
      {errore && !attesa && (
        <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700" role="alert">{errore}</p>
      )}
    </li>
  );
}

/** Avanzamento della riscrittura in blocco delle sintesi. */
interface Riscrittura {
  inCorso: boolean;
  totali: number;
  fatte: number;
  saltate: number;
  fallite: number;
}

/** Quanti interventi si caricano per volta. */
const PASSO = 50;

export function InterventiConsiglio() {
  const [voci, setVoci] = useState<Frammento[]>([]);
  const [totale, setTotale] = useState(0);
  const [errore, setErrore] = useState<string | null>(null);
  const [quanti, setQuanti] = useState(PASSO);
  const [filtro, setFiltro] = useState<"" | "PROPOSTO" | "APPROVATO" | "SCARTATO">("");
  const [simili, setSimili] = useState<Record<string, Simile>>({});
  const [riscrittura, setRiscrittura] = useState<Riscrittura | null>(null);

  const leggiRiscrittura = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/sintesi/riscrivi`, { cache: "no-store" });
      if (r.ok) setRiscrittura((await r.json()) as Riscrittura);
    } catch {
      // senza avanzamento la pagina funziona lo stesso
    }
  }, []);

  useEffect(() => { leggiRiscrittura(); }, [leggiRiscrittura]);

  async function riscriviTutte() {
    if (!window.confirm(
      "L'IA riscrive titolo, descrizione e citazione di tutti gli interventi non scartati, tranne quelli che hai corretto a mano.\n\n" +
      "Approvazioni e unioni restano; le attività collegate si aggiornano. Può durare più di un'ora.\n\nProcedo?")) return;
    const r = await fetch(`${BASE}/sintesi/riscrivi`, { method: "POST" });
    if (!r.ok && r.status !== 202 && r.status !== 409) setErrore(await messaggioDi(r));
    leggiRiscrittura();
  }

  const carica = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}?size=${quanti}${filtro ? `&stato=${filtro}` : ""}`, { cache: "no-store" });
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return;
      }
      const dati = (await r.json()) as { content?: Frammento[]; page?: { totalElements?: number } };
      setVoci(dati.content ?? []);
      setTotale(dati.page?.totalElements ?? dati.content?.length ?? 0);
      setErrore(null);
      // Proposte di unione: se non arrivano, la pagina funziona lo stesso senza.
      fetch(`${BASE}/simili`, { cache: "no-store" })
        .then((x) => (x.ok ? x.json() : {}))
        .then((x: Record<string, Simile>) => setSimili(x))
        .catch(() => setSimili({}));
    } catch {
      setErrore("Backend non raggiungibile.");
    }
  }, [quanti, filtro]);

  useEffect(() => {
    carica();
  }, [carica]);

  const filtri: Array<{ valore: typeof filtro; nome: string }> = [
    { valore: "", nome: "Tutti" },
    { valore: "PROPOSTO", nome: "Da approvare" },
    { valore: "APPROVATO", nome: "Approvati" },
    { valore: "SCARTATO", nome: "Scartati" },
  ];

  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between">
        <h2 className="font-semibold text-[#1a3a5c]">Interventi estratti</h2>
        <button type="button" onClick={carica} className="text-sm text-neutral-600 underline">Aggiorna</button>
      </div>
      <div className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-700 flex flex-wrap items-center gap-3">
        <button type="button" onClick={riscriviTutte} disabled={riscrittura?.inCorso}
          className="rounded-lg border border-[#1a3a5c] px-3 py-1.5 text-sm font-semibold text-[#1a3a5c] disabled:opacity-50">
          {riscrittura?.inCorso ? "Riscrittura in corso…" : "Riscrivi tutte le sintesi con l'IA"}
        </button>
        {riscrittura && (riscrittura.inCorso || riscrittura.totali > 0) && (
          <span role="status">
            {riscrittura.fatte + riscrittura.saltate + riscrittura.fallite} di {riscrittura.totali}: {riscrittura.fatte} riscritte,{" "}
            {riscrittura.saltate} lasciate com&apos;erano, {riscrittura.fallite} non riuscite.
            {riscrittura.inCorso ? " " : " Finito. "}
            <button type="button" className="underline" onClick={() => { leggiRiscrittura(); carica(); }}>Aggiorna</button>
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtra per stato">
        {filtri.map((x) => (
          <button
            key={x.nome}
            type="button"
            aria-pressed={filtro === x.valore}
            onClick={() => { setQuanti(PASSO); setFiltro(x.valore); }}
            className={`rounded-full border px-3 py-1 text-sm ${filtro === x.valore ? "border-[#1a3a5c] bg-[#1a3a5c] text-white" : "border-neutral-300 text-neutral-700 hover:bg-neutral-50"}`}
          >
            {x.nome}
          </button>
        ))}
      </div>
      {errore && <p className="text-sm text-red-600" role="alert">{errore}</p>}
      {voci.length === 0 ? (
        <p className="text-sm text-neutral-500">{filtro ? "Nessun intervento in questo stato." : "Ancora nessun intervento."}</p>
      ) : (
        <>
          <p className="text-xs text-neutral-500">{totale} interventi{totale > voci.length ? `, mostrati i ${voci.length} più recenti` : ""}</p>
          <ul className="space-y-3">
            {voci.map((f) => <Scheda key={f.id} f={f} simile={simili[f.id]} onFatto={carica} />)}
          </ul>
          {totale > voci.length && (
            <button
              type="button"
              onClick={() => setQuanti((n) => n + PASSO)}
              className="w-full rounded-lg border border-neutral-300 py-2 text-sm font-medium text-[#1a3a5c] hover:bg-neutral-50"
            >
              Mostra altri {Math.min(PASSO, totale - voci.length)} (ne restano {totale - voci.length})
            </button>
          )}
        </>
      )}
    </div>
  );
}
