/**
 * Proxy autenticato verso il backend Quarkus.
 *
 * Tutte le richieste a /api/cms/<path> vengono inoltrate a
 * BACKEND/api/<path> aggiungendo l'header Authorization con
 * il Keycloak access-token estratto dalla sessione server-side.
 *
 * Usato dagli editor admin per POST / PUT / DELETE (che richiedono auth).
 * Le GET pubbliche possono continuare a usare il rewrite /cms-api/*.
 */

import { auth } from "@/lib/auth";
import { NextRequest, NextResponse } from "next/server";

const BACKEND = (
  process.env.API_URL_SERVER ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:8080"
).replace(/\/$/, "");

async function proxy(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;

  /* ── Recupera il token Keycloak dalla sessione ────────────── */

  // Standalone auth() – legge i cookie dal contesto Next.js
  let accessToken: string | undefined;
  let sessionError: string | undefined;
  try {
    const session = await auth();
    const sessionRecord = session as unknown as Record<string, unknown> | null;
    accessToken = sessionRecord?.accessToken as string | undefined;
    sessionError = sessionRecord?.error as string | undefined;

    // Se il refresh token è scaduto, la sessione è invalida
    if (sessionError === "RefreshTokenError") {
      console.warn("[api/cms proxy] Sessione scaduta (RefreshTokenError) — necessario re-login");
      return NextResponse.json(
        { error: "session_expired", message: "La sessione è scaduta. Effettua nuovamente il login." },
        { status: 401 },
      );
    }

    // Se il token JWT è scaduto (verifica lato proxy)
    if (accessToken) {
      try {
        const payload = JSON.parse(
          Buffer.from(accessToken.split(".")[1], "base64url").toString(),
        );
        const now = Math.floor(Date.now() / 1000);
        if (payload.exp && payload.exp < now) {
          console.warn(`[api/cms proxy] Token JWT scaduto: exp=${payload.exp}, now=${now} (delta=${now - payload.exp}s)`);
          return NextResponse.json(
            { error: "session_expired", message: "Il token di accesso è scaduto. Effettua nuovamente il login." },
            { status: 401 },
          );
        }
      } catch { /* ignore decode errors */ }
    }

    if (!accessToken) {
      console.warn("[api/cms proxy] Nessun access token nella sessione");
      return NextResponse.json(
        { error: "session_expired", message: "Sessione non valida. Effettua il login." },
        { status: 401 },
      );
    }
  } catch (err) {
    console.error("[api/cms proxy] auth() failed:", err);
    return NextResponse.json(
      { error: "session_expired", message: "Errore nella verifica della sessione." },
      { status: 401 },
    );
  }

  /* ── Costruisci la richiesta verso il backend ─────────────── */

  const backendUrl = new URL(`/api/${path.join("/")}`, BACKEND);
  req.nextUrl.searchParams.forEach((v, k) => backendUrl.searchParams.set(k, v));

  console.log(
    `[api/cms proxy] ${req.method} → ${backendUrl.toString()}`,
    accessToken ? `Bearer ${accessToken.slice(0, 20)}…` : "NO TOKEN",
  );

  const headers = new Headers();
  const ct = req.headers.get("content-type");
  if (ct) headers.set("Content-Type", ct);
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const hasBody = !["GET", "HEAD"].includes(req.method);
  const body = hasBody ? await req.arrayBuffer() : undefined;

  if (hasBody) {
    const size = body?.byteLength ?? 0;
    console.log(`[api/cms proxy] body size: ${size} bytes`);
    // Log completo dei body piccoli (payload JSON tipici) per diagnosticare 400
    if (size > 0 && size < 2048 && (ct?.includes("json") ?? false)) {
      try {
        const asText = new TextDecoder().decode(body);
        console.log(`[api/cms proxy] body: ${asText}`);
      } catch { /* ignore */ }
    }
  }

  try {
    const upstream = await fetch(backendUrl.toString(), {
      method: req.method,
      headers,
      body,
    });

    const upstreamBody = await upstream.text();
    const logSuffix =
      upstream.status >= 400
        ? ` body[len=${upstreamBody.length}]: ${upstreamBody.substring(0, 500) || "<EMPTY>"}`
        : "";
    console.log(
      `[api/cms proxy] ← ${upstream.status} ${upstream.statusText}`,
      `(${req.method} ${backendUrl.toString()})${logSuffix}`,
    );

    // Se 401/403, il backend ha rifiutato il token → sessione da rinnovare
    if (upstream.status === 401 || upstream.status === 403) {
      console.warn("[api/cms proxy] AUTH REJECTED dal backend:", {
        status: upstream.status,
        wwwAuthenticate: upstream.headers.get("www-authenticate"),
      });
      return NextResponse.json(
        { error: "session_expired", message: "Il backend ha rifiutato il token. Effettua nuovamente il login." },
        { status: 401 },
      );
    }

    const resHeaders = new Headers();
    upstream.headers.forEach((v, k) => {
      if (!["transfer-encoding", "connection"].includes(k.toLowerCase())) {
        resHeaders.set(k, v);
      }
    });
    // Header diagnostico (rimuovere in produzione)
    resHeaders.set("X-Proxy-Debug", accessToken ? "token-sent" : "no-token");

    // Status che la spec HTTP impone vuoti (no body): 204 No Content,
    // 205 Reset Content, 304 Not Modified. Passare anche una stringa
    // vuota qui causa Next.js/Traefik a degradare in 502 (era il bug
    // dei DELETE che cancellavano ma davano 502 al client).
    const noBodyStatus = upstream.status === 204
        || upstream.status === 205
        || upstream.status === 304;
    if (noBodyStatus) {
      resHeaders.delete("content-length");
      resHeaders.delete("content-type");
      return new NextResponse(null, {
        status: upstream.status,
        statusText: upstream.statusText,
        headers: resHeaders,
      });
    }

    return new NextResponse(upstreamBody, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: resHeaders,
    });
  } catch (err) {
    console.error("[api/cms proxy]", err);
    return NextResponse.json(
      { error: "Backend non raggiungibile" },
      { status: 502 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const DELETE = proxy;
export const PATCH = proxy;

