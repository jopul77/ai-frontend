"use client";

import { useCallback, useEffect, useState } from "react";
import { InterventiConsiglio } from "@/components/admin/InterventiConsiglio";

/**
 * Estrazione degli interventi dalle sedute del Consiglio: stato dell'ultima
 * esecuzione e avvio a mano (ultime sedute oppure tutto lo storico).
 */

interface Esito {
  quando: string;
  seduteLette: number;
  seduteConInterventi: number;
  frammentiNuovi: number;
  errori: string[];
}

interface Stato {
  inCorso: boolean;
  ultimoEsito: Esito | null;
}

const BASE = "/api/cms/admin/frammenti-seduta/sync";

async function messaggioDi(r: Response): Promise<string> {
  const testo = await r.text().catch(() => "");
  try {
    const j = JSON.parse(testo) as { message?: string; detail?: string; error?: string };
    return j.message || j.detail || j.error || `Errore ${r.status}`;
  } catch {
    return testo.slice(0, 300) || `Errore ${r.status}`;
  }
}

export default function AdminConsiglioPage() {
  const [stato, setStato] = useState<Stato | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const aggiorna = useCallback(async () => {
    try {
      const r = await fetch(BASE, { cache: "no-store" });
      if (!r.ok) {
        setErrore(await messaggioDi(r));
        return;
      }
      setStato((await r.json()) as Stato);
    } catch {
      setErrore("Backend non raggiungibile.");
    }
  }, []);

  useEffect(() => {
    aggiorna();
  }, [aggiorna]);

  // Mentre l'estrazione gira, lo stato si rilegge da solo.
  useEffect(() => {
    if (!stato?.inCorso) return;
    const t = window.setInterval(aggiorna, 5000);
    return () => window.clearInterval(t);
  }, [stato?.inCorso, aggiorna]);

  async function avvia(storico: boolean) {
    setErrore(null);
    setAvviso(null);
    if (storico && !window.confirm("Leggo tutte le sedute dall'insediamento a oggi: può richiedere diversi minuti. Procedo?")) return;
    const r = await fetch(storico ? `${BASE}/storico` : BASE, { method: "POST" });
    if (r.status === 409) {
      setErrore(await messaggioDi(r));
    } else if (!r.ok) {
      setErrore(await messaggioDi(r));
    } else {
      setAvviso("Estrazione avviata.");
    }
    aggiorna();
  }

  const esito = stato?.ultimoEsito ?? null;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-[#1a3a5c]">Consiglio comunale</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Interventi estratti dalle sedute online e pubblicati tra le attività.
        </p>
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 p-5 space-y-4">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={stato?.inCorso}
            onClick={() => avvia(false)}
            className="px-4 py-2 rounded-lg bg-[#1a3a5c] text-white text-sm font-semibold disabled:opacity-50"
          >
            Leggi le ultime sedute
          </button>
          <button
            type="button"
            disabled={stato?.inCorso}
            onClick={() => avvia(true)}
            className="px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] text-sm font-semibold disabled:opacity-50"
          >
            Leggi tutto lo storico
          </button>
          <button type="button" onClick={aggiorna} className="px-4 py-2 rounded-lg text-sm text-neutral-600 underline">
            Aggiorna
          </button>
        </div>
        {stato?.inCorso && <p className="text-sm text-amber-700" role="status">Estrazione in corso…</p>}
        {avviso && !stato?.inCorso && <p className="text-sm text-neutral-700" role="status">{avviso}</p>}
        {errore && <p className="text-sm text-red-600" role="alert">{errore}</p>}
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 p-5">
        <h2 className="font-semibold text-[#1a3a5c] mb-3">Ultima esecuzione</h2>
        {esito ? (
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-neutral-500">Quando</dt>
            <dd>{new Date(esito.quando).toLocaleString("it-IT")}</dd>
            <dt className="text-neutral-500">Sedute lette</dt>
            <dd>{esito.seduteLette}</dd>
            <dt className="text-neutral-500">Sedute con interventi</dt>
            <dd>{esito.seduteConInterventi}</dd>
            <dt className="text-neutral-500">Interventi nuovi</dt>
            <dd>{esito.frammentiNuovi}</dd>
            <dt className="text-neutral-500">Errori</dt>
            <dd>{esito.errori.length === 0 ? "nessuno" : esito.errori.join(" · ")}</dd>
          </dl>
        ) : (
          <p className="text-sm text-neutral-500">
            Nessuna esecuzione dall&apos;ultimo avvio del backend.
          </p>
        )}
      </div>

      <InterventiConsiglio />
    </div>
  );
}
