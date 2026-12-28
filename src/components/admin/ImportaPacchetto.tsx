"use client";

import { useRef, useState } from "react";
import { api } from "@/lib/api";
import { createBlockId, serializeBlocks, type Block } from "@/components/admin/builder/types";

/**
 * Importa un pacchetto di contenuti: un file pagine.json più le immagini che
 * cita. Carica le immagini, crea (o aggiorna) le pagine e le lascia nel CMS,
 * dove si modificano come tutte le altre.
 *
 * Formato di pagine.json:
 *   { "pagine": [ { "slug": "...", "titolo": "...", "blocchi": [
 *       { "tipo": "apertura", "titolo": "...", "testo": "...", "immagine": "foto.jpg" },
 *       { "tipo": "testo", "html": "<p>...</p>" },
 *       { "tipo": "immagine", "file": "foto.jpg", "alt": "..." } ] } ] }
 */

type BloccoPacchetto =
  | { tipo: "apertura"; titolo: string; testo?: string; immagine?: string; pulsante?: string; indirizzo?: string }
  | { tipo: "testo"; html: string }
  | { tipo: "immagine"; file: string; alt?: string; didascalia?: string };

interface PaginaPacchetto {
  slug: string;
  titolo: string;
  blocchi: BloccoPacchetto[];
}

function leggiPacchetto(testo: string): PaginaPacchetto[] {
  const dati = JSON.parse(testo) as { pagine?: unknown };
  if (!Array.isArray(dati.pagine) || dati.pagine.length === 0) {
    throw new Error("Il file non contiene l'elenco «pagine».");
  }
  for (const p of dati.pagine as PaginaPacchetto[]) {
    if (!p?.slug || !/^[a-z0-9-]+$/.test(p.slug)) throw new Error(`Slug non valido: «${p?.slug ?? ""}».`);
    if (!p.titolo) throw new Error(`La pagina «${p.slug}» non ha titolo.`);
    if (!Array.isArray(p.blocchi)) throw new Error(`La pagina «${p.slug}» non ha blocchi.`);
  }
  return dati.pagine as PaginaPacchetto[];
}

/** Nomi dei file immagine citati dal pacchetto. */
function immaginiCitate(pagine: PaginaPacchetto[]): string[] {
  const nomi = new Set<string>();
  for (const p of pagine) {
    for (const b of p.blocchi) {
      if (b.tipo === "apertura" && b.immagine) nomi.add(b.immagine);
      if (b.tipo === "immagine" && b.file) nomi.add(b.file);
    }
  }
  return [...nomi];
}

function blocchiDi(pagina: PaginaPacchetto, indirizzi: Map<string, string>): Block[] {
  const out: unknown[] = [];
  for (const b of pagina.blocchi) {
    if (b.tipo === "apertura") {
      out.push({
        id: createBlockId(),
        type: "hero",
        props: {
          title: b.titolo,
          subtitle: b.testo ?? "",
          bgImage: b.immagine ? indirizzi.get(b.immagine) ?? "" : "",
          ctaText: b.pulsante ?? "",
          ctaUrl: b.indirizzo ?? "",
          bgColor: "#2E5A96",
          textColor: "#ffffff",
          align: "left",
          overlay: false,
        },
      });
    } else if (b.tipo === "testo") {
      out.push({ id: createBlockId(), type: "text", props: { html: b.html } });
    } else if (b.tipo === "immagine") {
      out.push({
        id: createBlockId(),
        type: "image",
        props: { src: indirizzi.get(b.file) ?? "", alt: b.alt ?? "", caption: b.didascalia ?? "", rounded: true, shadow: false },
      });
    }
  }
  return out as Block[];
}

async function esiste(slug: string): Promise<boolean> {
  try {
    return (await fetch(`/cms-api/pages/${slug}`, { cache: "no-store" })).ok;
  } catch {
    return false;
  }
}

export function ImportaPacchetto() {
  const campo = useRef<HTMLInputElement>(null);
  const [stato, setStato] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [inCorso, setInCorso] = useState(false);

  async function importa(elenco: FileList | null) {
    setErrore(null);
    setStato(null);
    const file = Array.from(elenco ?? []);
    if (file.length === 0) return;
    setInCorso(true);
    try {
      const json = file.find((f) => f.name.toLowerCase().endsWith(".json"));
      if (!json) throw new Error("Tra i file scelti manca pagine.json.");
      const pagine = leggiPacchetto(await json.text());

      const perNome = new Map(file.map((f) => [f.name, f]));
      const mancanti = immaginiCitate(pagine).filter((n) => !perNome.has(n));
      if (mancanti.length > 0) throw new Error(`Mancano queste immagini: ${mancanti.join(", ")}. Seleziona tutti i file della cartella.`);

      const presenti: string[] = [];
      for (const p of pagine) if (await esiste(p.slug)) presenti.push(p.slug);
      const nuove = pagine.length - presenti.length;
      const domanda =
        `Pagine da creare: ${nuove}.` +
        (presenti.length > 0 ? `\nPagine già presenti che verranno SOVRASCRITTE: ${presenti.join(", ")}.` : "") +
        `\nImmagini da caricare: ${immaginiCitate(pagine).length}.\n\nProcedo?`;
      if (!window.confirm(domanda)) return;

      const indirizzi = new Map<string, string>();
      for (const nome of immaginiCitate(pagine)) {
        setStato(`Carico ${nome}…`);
        const media = await api.media.upload(perNome.get(nome) as File);
        indirizzi.set(nome, media.url?.startsWith("http") ? media.url : `/cms-api/media/${media.id}`);
      }

      for (const p of pagine) {
        setStato(`Salvo la pagina ${p.slug}…`);
        const dati = { title: p.titolo, slug: p.slug, content: serializeBlocks(blocchiDi(p, indirizzi)), status: "publish" };
        if (presenti.includes(p.slug)) await api.pages.update(p.slug, dati);
        else await api.pages.create(dati);
      }
      setStato(`Fatto: ${pagine.length} pagine salvate, ${indirizzi.size} immagini caricate. Ricarica la pagina per vederle.`);
    } catch (e) {
      setStato(null);
      setErrore(e instanceof Error ? e.message : "Importazione non riuscita.");
    } finally {
      setInCorso(false);
      if (campo.current) campo.current.value = "";
    }
  }

  return (
    <div className="rounded-xl border border-dashed border-neutral-300 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={inCorso}
          onClick={() => campo.current?.click()}
          className="px-4 py-2 rounded-lg border border-[#1a3a5c] text-[#1a3a5c] font-semibold hover:bg-[#1a3a5c] hover:text-white transition-colors disabled:opacity-50"
        >
          {inCorso ? "Importazione in corso…" : "Importa pacchetto di contenuti"}
        </button>
        <span className="text-neutral-500">
          Seleziona insieme <code>pagine.json</code> e tutte le immagini della cartella.
        </span>
      </div>
      <input
        ref={campo}
        type="file"
        multiple
        accept=".json,image/*"
        className="hidden"
        onChange={(e) => importa(e.target.files)}
      />
      {stato && <p className="mt-3 text-neutral-700" role="status">{stato}</p>}
      {errore && <p className="mt-3 text-red-600" role="alert">{errore}</p>}
    </div>
  );
}
