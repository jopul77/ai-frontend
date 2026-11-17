/**
 * Costruisce i deep-link "Aggiungi al calendario" per i provider supportati.
 *
 *   - Google Calendar: render template che apre la finestra di creazione
 *     evento già pre-compilata. Doc:
 *     https://github.com/InteractionDesignFoundation/add-event-to-calendar-docs/blob/main/services/google.md
 *
 *   - Outlook Live: deep-link a outlook.live.com/calendar/0/deeplink/compose
 *     che apre il form di creazione evento. Funziona sia per account
 *     personali che, lato @outlook.com, per Office365.
 *
 *   - Apple Calendar: usiamo il file .ics nativo. Su iOS/macOS aprire
 *     un .ics avvia automaticamente Calendar.app con preview dell'evento.
 *
 * Tutte le date sono in time zone "Europe/Rome": Google Calendar accetta
 * il parametro `ctz=Europe/Rome` e Outlook usa l'offset locale UTC del
 * browser dell'utente al momento dell'apertura. Per evitare disallineamenti
 * convertiamo gli orari Europe/Rome in UTC esplicitamente per Outlook.
 */

export interface CalendarEventInput {
  slug: string;
  titolo: string;
  /** YYYY-MM-DD */
  data: string;
  /** YYYY-MM-DD (opzionale, eventi multi-giorno) */
  dataFine?: string | null;
  /** "HH:mm" o "HH:mm:ss" (opzionale, evento all-day se mancante) */
  oraInizio?: string | null;
  oraFine?: string | null;
  luogo?: string | null;
  indirizzo?: string | null;
  descrizione?: string | null;
  organizzatori?: string | null;
}

export interface CalendarLinks {
  icsUrl: string;
  googleCalendarUrl: string;
  outlookUrl: string;
}

/** Strip HTML rapido per descrizione plaintext nei deep-link. */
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

/** "YYYY-MM-DD" → "YYYYMMDD" */
function toCompactDate(yyyyMmDd: string): string {
  return yyyyMmDd.replace(/-/g, "").slice(0, 8);
}

/** "HH:mm[:ss]" → "HHmmss" */
function toCompactTime(hhmm: string): string {
  const parts = hhmm.split(":");
  const hh = (parts[0] ?? "00").padStart(2, "0");
  const mm = (parts[1] ?? "00").padStart(2, "0");
  const ss = (parts[2] ?? "00").padStart(2, "0");
  return `${hh}${mm}${ss}`;
}

/** Aggiunge N giorni a YYYY-MM-DD e restituisce YYYYMMDD. */
function addDaysCompact(yyyyMmDd: string, days: number): string {
  const d = new Date(`${yyyyMmDd}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/**
 * Determina l'offset UTC (in ore) per Europe/Rome a una data data.
 * Necessario per Outlook che pretende ISO con offset esplicito o UTC.
 *
 * Implementazione: Europe/Rome = UTC+1 (CET) da ultima domenica di
 * ottobre (03:00) a ultima domenica di marzo (02:00); UTC+2 (CEST)
 * altrimenti. Calcolo dell'ultima domenica del mese in JS puro per
 * evitare dipendenze runtime (date-fns-tz/luxon) lato Node.
 */
function romeOffsetHours(yyyyMmDd: string, hhmm = "12:00"): number {
  const [yStr, mStr, dStr] = yyyyMmDd.split("-");
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10); // 1..12
  const day = parseInt(dStr, 10);
  const [hStr] = hhmm.split(":");
  const hour = parseInt(hStr || "0", 10);

  const lastSundayOfMonth = (yr: number, m1Based: number): number => {
    // m1Based 1..12. Costruisco l'ultimo giorno del mese in UTC e
    // sottraggo per arrivare alla domenica.
    const last = new Date(Date.UTC(yr, m1Based, 0)); // giorno 0 del mese successivo = ultimo del mese
    const dow = last.getUTCDay(); // 0 = dom
    return last.getUTCDate() - dow;
  };

  const dstStartDay = lastSundayOfMonth(year, 3); // ultima dom di marzo
  const dstEndDay = lastSundayOfMonth(year, 10); // ultima dom di ottobre

  // Ordinamento (year, month, day, hour) tra l'evento e i confini DST.
  const eventKey = month * 1_000_000 + day * 10_000 + hour * 100;
  const dstStartKey = 3 * 1_000_000 + dstStartDay * 10_000 + 2 * 100; // 02:00 locale
  const dstEndKey = 10 * 1_000_000 + dstEndDay * 10_000 + 3 * 100; // 03:00 locale

  const inDst = eventKey >= dstStartKey && eventKey < dstEndKey;
  return inDst ? 2 : 1;
}

/** Converte data + ora locale Europe/Rome in stringa ISO UTC "YYYYMMDDTHHmmssZ". */
function romeLocalToUtcCompact(yyyyMmDd: string, hhmm: string): string {
  const offset = romeOffsetHours(yyyyMmDd, hhmm);
  const [yStr, mStr, dStr] = yyyyMmDd.split("-");
  const [hStr, mnStr, sStr = "00"] = hhmm.split(":");
  // Costruisco un Date in UTC sottraendo l'offset.
  const d = new Date(
    Date.UTC(
      parseInt(yStr, 10),
      parseInt(mStr, 10) - 1,
      parseInt(dStr, 10),
      parseInt(hStr, 10) - offset,
      parseInt(mnStr, 10),
      parseInt(sStr, 10),
    ),
  );
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${y}${m}${day}T${hh}${mm}${ss}Z`;
}

/** Converte data + ora locale Europe/Rome in ISO 8601 "YYYY-MM-DDTHH:mm:ss" UTC. */
function romeLocalToUtcIso(yyyyMmDd: string, hhmm: string): string {
  const compact = romeLocalToUtcCompact(yyyyMmDd, hhmm);
  // Compact è "YYYYMMDDTHHMMSSZ"; lo normalizzo a "YYYY-MM-DDTHH:MM:SSZ"
  return (
    compact.slice(0, 4) +
    "-" +
    compact.slice(4, 6) +
    "-" +
    compact.slice(6, 8) +
    "T" +
    compact.slice(9, 11) +
    ":" +
    compact.slice(11, 13) +
    ":" +
    compact.slice(13, 15) +
    "Z"
  );
}

/**
 * Calcola l'orario di fine: priorita' a oraFine; in mancanza, +1h
 * dall'orario di inizio (rispettando la stessa data).
 */
function defaultEnd(
  data: string,
  oraInizio: string,
  dataFine: string | null | undefined,
  oraFine: string | null | undefined,
): { date: string; time: string } {
  if (oraFine) {
    return { date: dataFine || data, time: oraFine };
  }
  const [hStr, mStr] = oraInizio.split(":");
  const h = parseInt(hStr, 10) || 0;
  const m = parseInt(mStr, 10) || 0;
  const endH = (h + 1) % 24;
  return {
    date: dataFine || data,
    time: `${String(endH).padStart(2, "0")}:${String(m).padStart(2, "0")}`,
  };
}

export function buildCalendarLinks(ev: CalendarEventInput): CalendarLinks {
  const icsUrl = `/api/eventi/${encodeURIComponent(ev.slug)}/calendar.ics`;

  const locationParts = [ev.luogo, ev.indirizzo].filter(Boolean) as string[];
  const location = locationParts.join(" — ");

  const descrParts: string[] = [];
  if (ev.descrizione) descrParts.push(stripHtml(ev.descrizione));
  if (ev.organizzatori) descrParts.push(`Organizzato da: ${ev.organizzatori}`);
  const description = descrParts.join("\n\n");

  // ── Google Calendar ──────────────────────────────────────────
  // dates= per timed events: "YYYYMMDDTHHmmss/YYYYMMDDTHHmmss" + ctz=Europe/Rome
  // dates= per all-day:      "YYYYMMDD/YYYYMMDD" (end exclusive)
  let gDates: string;
  if (ev.oraInizio) {
    const startDate = toCompactDate(ev.data);
    const startTime = toCompactTime(ev.oraInizio);
    const end = defaultEnd(ev.data, ev.oraInizio, ev.dataFine, ev.oraFine);
    gDates = `${startDate}T${startTime}/${toCompactDate(end.date)}T${toCompactTime(end.time)}`;
  } else {
    const endInclusive = ev.dataFine || ev.data;
    gDates = `${toCompactDate(ev.data)}/${addDaysCompact(endInclusive, 1)}`;
  }

  const gParams = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.titolo,
    dates: gDates,
  });
  if (description) gParams.set("details", description);
  if (location) gParams.set("location", location);
  if (ev.oraInizio) gParams.set("ctz", "Europe/Rome");
  const googleCalendarUrl = `https://calendar.google.com/calendar/render?${gParams.toString()}`;

  // ── Outlook Live ─────────────────────────────────────────────
  // Endpoint compose richiede ISO con timezone (UTC funziona affidabilmente).
  let startdt: string;
  let enddt: string;
  let allday = "false";
  if (ev.oraInizio) {
    startdt = romeLocalToUtcIso(ev.data, ev.oraInizio);
    const end = defaultEnd(ev.data, ev.oraInizio, ev.dataFine, ev.oraFine);
    enddt = romeLocalToUtcIso(end.date, end.time);
  } else {
    startdt = `${ev.data}T00:00:00`;
    const endDay = addDaysCompact(ev.dataFine || ev.data, 1);
    enddt = `${endDay.slice(0, 4)}-${endDay.slice(4, 6)}-${endDay.slice(6, 8)}T00:00:00`;
    allday = "true";
  }

  const oParams = new URLSearchParams({
    path: "/calendar/action/compose",
    rru: "addevent",
    subject: ev.titolo,
    startdt,
    enddt,
    allday,
  });
  if (description) oParams.set("body", description);
  if (location) oParams.set("location", location);
  const outlookUrl = `https://outlook.live.com/calendar/0/deeplink/compose?${oParams.toString()}`;

  return { icsUrl, googleCalendarUrl, outlookUrl };
}

