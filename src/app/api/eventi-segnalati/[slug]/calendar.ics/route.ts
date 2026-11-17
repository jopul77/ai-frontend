import { NextRequest, NextResponse } from "next/server";

/**
 * GET /api/eventi-segnalati/[slug]/calendar.ics
 * ─────────────────────────────────────────────
 * File iCalendar (RFC 5545) scaricabile per un EVENTO SEGNALATO (esterno).
 * Speculare a /api/eventi/[slug]/calendar.ics ma legge dall'endpoint pubblico
 * /api/eventi-esterni/_by-slug/{slug} e mappa i campi del DTO esterno
 * (title→titolo, location→luogo, address→indirizzo, description→descrizione).
 */

interface EventoEsternoPayload {
  slug: string;
  title: string;
  data: string;
  dataFine?: string | null;
  oraInizio?: string | null;
  oraFine?: string | null;
  location?: string | null;
  address?: string | null;
  description?: string | null;
  organizzatori?: string | null;
}

function icsEscape(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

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

function toIcsDate(yyyyMmDd: string): string {
  return yyyyMmDd.replace(/-/g, "").slice(0, 8);
}

function toIcsTime(hhMm: string): string {
  const parts = hhMm.split(":");
  const hh = (parts[0] ?? "00").padStart(2, "0");
  const mm = (parts[1] ?? "00").padStart(2, "0");
  const ss = (parts[2] ?? "00").padStart(2, "0");
  return `${hh}${mm}${ss}`;
}

function addDaysIcs(yyyyMmDd: string, days: number): string {
  const d = new Date(`${yyyyMmDd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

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

function buildIcs(e: EventoEsternoPayload, host: string): string {
  const uid = `evento-esterno-${e.slug}@${host}`;
  const dtstamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Centro Culturale Pascal//Eventi segnalati//IT",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  if (e.oraInizio) {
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
  lines.push(`SUMMARY:${icsEscape(e.title)}`);

  if (e.oraInizio) {
    lines.push(`DTSTART;TZID=Europe/Rome:${toIcsDate(e.data)}T${toIcsTime(e.oraInizio)}`);
    const endDateRaw = e.dataFine || e.data;
    if (e.oraFine) {
      lines.push(`DTEND;TZID=Europe/Rome:${toIcsDate(endDateRaw)}T${toIcsTime(e.oraFine)}`);
    } else {
      const [h, m] = e.oraInizio.split(":").map((n) => parseInt(n, 10) || 0);
      const endH = (h + 1) % 24;
      const endTime = `${String(endH).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
      lines.push(`DTEND;TZID=Europe/Rome:${toIcsDate(endDateRaw)}T${endTime}`);
    }
  } else {
    lines.push(`DTSTART;VALUE=DATE:${toIcsDate(e.data)}`);
    lines.push(`DTEND;VALUE=DATE:${addDaysIcs(e.dataFine || e.data, 1)}`);
  }

  const locationParts = [e.location, e.address].filter(Boolean) as string[];
  if (locationParts.length > 0) {
    lines.push(`LOCATION:${icsEscape(locationParts.join(" — "))}`);
  }

  const descParts: string[] = [];
  if (e.description) descParts.push(stripHtml(e.description));
  if (e.organizzatori) descParts.push(`Organizzato da: ${e.organizzatori}`);
  const eventoUrl = `https://${host}/eventi-segnalati/${e.slug}`;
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

  const apiBase = (
    process.env.API_URL_SERVER ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8080"
  ).replace(/\/$/, "");
  const apiBaseHasPrefix = /\/api\/?$/.test(apiBase);
  const url = `${apiBase}${apiBaseHasPrefix ? "" : "/api"}/eventi-esterni/_by-slug/${encodeURIComponent(slug)}`;

  let e: EventoEsternoPayload;
  try {
    const res = await fetch(url, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!res.ok) {
      return new NextResponse(`Evento non trovato (${res.status})`, {
        status: res.status === 404 ? 404 : 502,
      });
    }
    e = (await res.json()) as EventoEsternoPayload;
  } catch (err) {
    console.error("[eventi-segnalati calendar.ics] fetch fallito", err);
    return new NextResponse("Backend irraggiungibile", { status: 502 });
  }

  if (!e?.title || !e?.data) {
    return new NextResponse("Evento incompleto", { status: 422 });
  }

  const host = req.headers.get("host") || "ccpascal.cloud";
  const ics = buildIcs(e, host);

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="evento-segnalato-${slug}.ics"`,
      "Cache-Control": "public, max-age=300",
    },
  });
}
