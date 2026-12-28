import type { NextRequest } from "next/server";

/**
 * Inoltro delle richieste al backend del sito.
 *
 * L'indirizzo si legge a ogni richiesta dalle variabili d'ambiente del
 * contenitore, non al momento della build: la stessa immagine punta sempre al
 * backend del sito su cui gira e non può finire su quello di un altro sito.
 */
function backend(): string {
  return (
    process.env.API_URL_SERVER ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8080"
  ).replace(/\/$/, "");
}

/** Intestazioni che valgono per un solo tratto della connessione. */
const SOLO_TRATTA = ["host", "connection", "content-length", "transfer-encoding", "keep-alive", "upgrade"];

export async function inoltra(req: NextRequest, segmenti: string[], sotto = ""): Promise<Response> {
  const base = backend();
  const radice = /\/api$/.test(base) ? base : `${base}/api`;
  const percorso = segmenti.map(encodeURIComponent).join("/");
  const url = `${radice}${sotto}/${percorso}${req.nextUrl.search}`;

  const headers = new Headers(req.headers);
  for (const h of SOLO_TRATTA) headers.delete(h);

  const init: RequestInit & { duplex?: "half" } = {
    method: req.method,
    headers,
    redirect: "manual",
    cache: "no-store",
  };
  if (req.method !== "GET" && req.method !== "HEAD") {
    init.body = req.body;
    init.duplex = "half";
  }

  let risposta: Response;
  try {
    risposta = await fetch(url, init);
  } catch {
    return Response.json({ error: "Backend non raggiungibile" }, { status: 502 });
  }
  const out = new Headers(risposta.headers);
  // il corpo arriva già decompresso: lunghezza e codifica originali non valgono più
  for (const h of ["content-encoding", "content-length", "transfer-encoding", "connection"]) out.delete(h);
  return new Response(risposta.body, { status: risposta.status, statusText: risposta.statusText, headers: out });
}
