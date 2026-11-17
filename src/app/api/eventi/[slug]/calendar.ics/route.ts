import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/eventi/[slug]/calendar.ics
 * ────────────────────────────────────
 * Restituisce un file iCalendar (RFC 5545) scaricabile per importare
 * l'evento in Google/Apple/Outlook Calendar.
 *
 * Il link a questo endpoint è esposto dalla pagina di dettaglio evento
 * (`src/app/eventi/[slug]/page.tsx`). Prima d'ora la rotta non esisteva
 * e il browser mostrava "Il file non era disponibile sul sito".
 *
 * I dati vengono recuperati dal backend Spring tramite il proxy interno
 * `/cms-api/eventi/{slug}` (che a sua volta è risolto da `next.config.mjs`
 * verso `API_URL_SERVER`). Server-side dobbiamo però usare un URL assoluto.
 *
 * Note di formato:
 *  - Se `oraInizio` è presente usiamo DTSTART/DTEND con TZID=Europe/Rome.
 *  - Se manca usiamo VALUE=DATE per l'evento "all-day".
 *  - `dataFine` è inclusiva nella nostra UI; in iCal DTEND è esclusivo per
 *    gli eventi all-day, quindi sommiamo +1 giorno (cfr. RFC 5545 §3.6.1).
 *  - Le sequenze CRLF sono richieste dallo standard.
 */

interface EventoIcsPayload {
  slug: string;
  titolo: string;
  data: string; // YYYY-MM-DD
  dataFine?: string | null;
  oraInizio?: string | null; // "HH:mm" o "HH:mm:ss"
  oraFine?: string | null;
  luogo?: string | null;
  indirizzo?: string | null;
  descrizione?: string | null;
  organizzatori?: string | null;
  linkUrl?: string | null;
}

/** Escape RFC 5545: backslash, virgola, punto e virgola, newline. */
function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Plain-text dal possibile HTML che può finire in `descrizione`. */
function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<br\s*\/?>(\s*)/gi, "\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** "YYYY-MM-DD" → "YYYYMMDD". */
function toIcsDate(yyyyMmDd: string): string {
  return yyyyMmDd.replace(/-/g, "").slice(0, 8);
}

/** "HH:mm" o "HH:mm:ss" → "HHmmss". */
function toIcsTime(hhMm: string): string {
  const parts = hhMm.split(":");
  const hh = (parts[0] ?? "00").padStart(2, "0");
  const mm = (parts[1] ?? "00").padStart(2, "0");
  const ss = (parts[2] ?? "00").padStart(2, "0");
  return `${hh}${mm}${ss}`;
}

/** Aggiunge N giorni a una data YYYY-MM-DD e restituisce YYYYMMDD. */
function addDaysIcs(yyyyMmDd: string, days: number): string {
  const d = new Date(`${yyyyMmDd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/** Linee >75 ottetti vanno foldate (RFC 5545 §3.1). */
function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const out: string[] = [];
  let i = 0;
  while (i < line.length) {
    const chunk = i === 0 ? line.slice(0, 75) : " " + line.slice(i, i + 74);
    out.push(chunk);
    i += i === 0 ? 75 : 74;
  }
  return out.join("\r\n");
}

function buildIcs(evento: EventoIcsPayload, host: string): string {
  const uid = `evento-${evento.slug}@${host}`;
  const dtstamp =
    new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Centro Culturale Pascal//Eventi//IT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  // VTIMEZONE base per Europe/Rome (sufficiente per i client moderni).
  if (evento.oraInizio) {
    lines.push(
      "BEGIN:VTIMEZONE",
      "TZID:Europe/Rome",
      "BEGIN:DAYLIGHT",
      "TZOFFSETFROM:+0100",
      "TZOFFSETTO:+0200",
      "TZNAME:CEST",
      "DTSTART:19700329T020000",
      "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
      "END:DAYLIGHT",
      "BEGIN:STANDARD",
      "TZOFFSETFROM:+0200",
      "TZOFFSETTO:+0100",
      "TZNAME:CET",
      "DTSTART:19701025T030000",
      "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
      "END:STANDARD",
      "END:VTIMEZONE",
    );
  }

  lines.push("BEGIN:VEVENT");
  lines.push(`UID:${uid}`);
  lines.push(`DTSTAMP:${dtstamp}`);
  lines.push(`SUMMARY:${icsEscape(evento.titolo)}`);

  if (evento.oraInizio) {
    const startDate = toIcsDate(evento.data);
    const startTime = toIcsTime(evento.oraInizio);
    lines.push(`DTSTART;TZID=Europe/Rome:${startDate}T${startTime}`);

    // Calcolo DTEND: priorita' a oraFine. Se assente assumiamo +1h.
    const endDateRaw = evento.dataFine || evento.data;
    if (evento.oraFine) {
      lines.push(
        `DTEND;TZID=Europe/Rome:${toIcsDate(endDateRaw)}T${toIcsTime(evento.oraFine)}`,
      );
    } else {
      // +1h dopo lo start
      const [h, m] = evento.oraInizio.split(":").map((n) => parseInt(n, 10) || 0);
      const endH = (h + 1) % 24;
      const endTime = `${String(endH).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
      lines.push(
        `DTEND;TZID=Europe/Rome:${toIcsDate(endDateRaw)}T${endTime}`,
      );
    }
  } else {
    // All-day. DTEND deve essere il giorno successivo (esclusivo).
    lines.push(`DTSTART;VALUE=DATE:${toIcsDate(evento.data)}`);
    const inclusiveEnd = evento.dataFine || evento.data;
    lines.push(`DTEND;VALUE=DATE:${addDaysIcs(inclusiveEnd, 1)}`);
  }

  // Location: indirizzo è più utile del solo "luogo" generico se presente.
  const locationParts = [evento.luogo, evento.indirizzo].filter(Boolean) as string[];
  if (locationParts.length > 0) {
    lines.push(`LOCATION:${icsEscape(locationParts.join(" — "))}`);
  }

  // Description: include organizzatori e link evento sul sito.
  const descParts: string[] = [];
  if (evento.descrizione) descParts.push(stripHtml(evento.descrizione));
  if (evento.organizzatori) descParts.push(`Organizzato da: ${evento.organizzatori}`);
  const eventoUrl = `https://${host}/eventi/${evento.slug}`;
  descParts.push(`Dettagli: ${eventoUrl}`);
  lines.push(`DESCRIPTION:${icsEscape(descParts.join("\n\n"))}`);
  lines.push(`URL:${eventoUrl}`);

  lines.push("END:VEVENT");
  lines.push("END:VCALENDAR");

  return lines.map(foldLine).join("\r\n") + "\r\n";
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> },
) {
  const { slug } = await params;

  // Il backend Spring espone l'evento su /api/eventi/{slug}. Server-side
  // possiamo chiamarlo direttamente bypassando il rewrite, così evitiamo
  // un round-trip self-hosted.
  const apiBase = (
    process.env.API_URL_SERVER ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8080"
  ).replace(/\/$/, "");
  const apiBaseHasPrefix = /\/api\/?$/.test(apiBase);
  const eventoUrl = `${apiBase}${apiBaseHasPrefix ? "" : "/api"}/eventi/${encodeURIComponent(slug)}`;

  let evento: EventoIcsPayload;
  try {
    const res = await fetch(eventoUrl, {
      // L'endpoint è pubblico → niente cookie. Cache breve per evitare
      // di martellare il backend se l'utente clicca più volte.
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return new NextResponse(`Evento non trovato (${res.status})`, {
        status: res.status === 404 ? 404 : 502,
      });
    }
    evento = (await res.json()) as EventoIcsPayload;
  } catch (err) {
    console.error("[calendar.ics] fetch evento fallito", err);
    return new NextResponse("Backend irraggiungibile", { status: 502 });
  }

  if (!evento?.titolo || !evento?.data) {
    return new NextResponse("Evento incompleto", { status: 422 });
  }

  const host = req.headers.get("host") || "ccpascal.cloud";
  const ics = buildIcs(evento, host);

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="evento-${slug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}

