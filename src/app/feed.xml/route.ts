/**
 * /feed.xml — Atom feed aggregato di approfondimenti + eventi.
 *
 * <p>Atom (non RSS 2.0) perche':</p>
 * <ul>
 *   <li>Standard moderno (RFC 4287) con date ISO 8601 ben definite</li>
 *   <li>Supporta {@code <category>} multipli con term/scheme</li>
 *   <li>Distingue {@code <summary>} (snippet) da {@code <content>} (HTML completo)</li>
 *   <li>I crawler LLM (Perplexity, Claude Web) lo preferiscono per la
 *       semantica piu' pulita; lettori RSS classici (Feedly, NetNewsWire)
 *       lo gestiscono comunque nativamente</li>
 * </ul>
 *
 * <p>Aggregati: ultimi 20 approfondimenti PUBLISHED + 10 eventi futuri,
 * sortati per data desc (approfondimenti) / asc (eventi prossimi). Limite
 * 30 entry totali per non sforare i feed reader.</p>
 */

import { api, type ApprofondimentoDto, type EventoDto } from "@/lib/api";
import { isTemaStorico } from "@/lib/pagine-fisse";
import type { NextRequest } from "next/server";

export const revalidate = 1800; // 30min — i feed reader fanno polling frequente

function resolveBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${protocol}://${host}`;
  return "https://ccpascal.it";
}

const SITE_NAME = "Centro Culturale Blaise Pascal";
const SITE_EMAIL = "centroculturalepascal@gmail.com";

function escapeXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function isoOrNow(v?: string | null): string {
  try {
    if (!v) return new Date().toISOString();
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return new Date().toISOString();
    return d.toISOString();
  } catch {
    return new Date().toISOString();
  }
}

/**
 * Cap del contenuto HTML a ~2000 char per non far esplodere i feed
 * reader. I crawler LLM si accontentano del summary; chi vuole l'HTML
 * completo segue il link.
 */
function truncateHtml(html: string | null | undefined, max = 2000): string {
  if (!html) return "";
  const stripped = html.replace(/\s+/g, " ").trim();
  return stripped.length > max ? stripped.slice(0, max) + "…" : stripped;
}

export async function GET(req: NextRequest) {
  // Intestazione e contatti del feed sono quelli del sito storico: altrove non va servito.
  if (!(await isTemaStorico())) return new Response("Not found", { status: 404 });
  const baseUrl = resolveBaseUrl(req);

  // Fetch in parallelo: 20 approfondimenti recenti + 10 eventi prossimi
  const [approfRes, eventiRes] = await Promise.all([
    api.approfondimenti.list({ page: 0, size: 20 }).catch(() => null),
    api.eventi.list({ page: 0, size: 10, filter: "upcoming" }).catch(() => null),
  ]);
  const approfondimenti = approfRes?.items ?? [];
  const eventi = eventiRes?.items ?? [];

  // Costruiamo le entry e le mergiamo per data desc per il feed
  type Entry = {
    id: string;
    title: string;
    link: string;
    updated: string;
    summary: string;
    content: string;
    authors: string[];
    categories: string[];
  };

  const entries: Entry[] = [];

  for (const a of approfondimenti as ApprofondimentoDto[]) {
    entries.push({
      id: `${baseUrl}/approfondimenti/${a.slug}`,
      title: a.titolo,
      link: `${baseUrl}/approfondimenti/${a.slug}`,
      updated: isoOrNow(a.data),
      summary: a.textExtract?.replace(/\s+/g, " ").trim().slice(0, 300) ?? a.titolo,
      content: truncateHtml(a.contenuto),
      authors: a.autori && a.autori.length > 0 ? a.autori : a.fonte ? [a.fonte] : [SITE_NAME],
      categories: a.categories?.map((c) => c.name) ?? [],
    });
  }

  for (const e of eventi as EventoDto[]) {
    const dateStr = e.data
      ? new Date(e.data).toLocaleDateString("it-IT", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        })
      : "";
    const summary = [dateStr, e.luogo, e.descrizione].filter(Boolean).join(" — ").slice(0, 300);
    entries.push({
      id: `${baseUrl}/eventi/${e.slug}`,
      title: `[Evento] ${e.titolo}`,
      link: `${baseUrl}/eventi/${e.slug}`,
      updated: isoOrNow(e.data),
      summary,
      content: truncateHtml(e.contenuto || e.descrizione),
      authors: [SITE_NAME],
      categories: ["Eventi"],
    });
  }

  // Sort by updated desc, cap 30
  entries.sort((a, b) => b.updated.localeCompare(a.updated));
  const capped = entries.slice(0, 30);

  const feedUpdated = capped[0]?.updated ?? new Date().toISOString();

  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="utf-8"?>');
  lines.push('<feed xmlns="http://www.w3.org/2005/Atom">');
  lines.push(`  <title>${escapeXml(SITE_NAME)}</title>`);
  lines.push(`  <subtitle>Approfondimenti ed eventi del Centro Culturale Blaise Pascal di Reggio Emilia</subtitle>`);
  lines.push(`  <link href="${baseUrl}/" />`);
  lines.push(`  <link href="${baseUrl}/feed.xml" rel="self" type="application/atom+xml" />`);
  lines.push(`  <id>${baseUrl}/</id>`);
  lines.push(`  <updated>${feedUpdated}</updated>`);
  lines.push(`  <author><name>${escapeXml(SITE_NAME)}</name><email>${SITE_EMAIL}</email></author>`);
  lines.push(`  <rights>© ${new Date().getFullYear()} Centro Culturale Blaise Pascal APS</rights>`);
  lines.push(`  <generator uri="${baseUrl}">Next.js</generator>`);

  for (const e of capped) {
    lines.push("  <entry>");
    lines.push(`    <id>${escapeXml(e.id)}</id>`);
    lines.push(`    <title>${escapeXml(e.title)}</title>`);
    lines.push(`    <link href="${escapeXml(e.link)}" />`);
    lines.push(`    <updated>${e.updated}</updated>`);
    lines.push(`    <published>${e.updated}</published>`);
    for (const author of e.authors) {
      lines.push(`    <author><name>${escapeXml(author)}</name></author>`);
    }
    for (const cat of e.categories) {
      lines.push(`    <category term="${escapeXml(cat)}" />`);
    }
    if (e.summary) {
      lines.push(`    <summary type="text">${escapeXml(e.summary)}</summary>`);
    }
    if (e.content) {
      lines.push(`    <content type="html">${escapeXml(e.content)}</content>`);
    }
    lines.push("  </entry>");
  }
  lines.push("</feed>");

  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "application/atom+xml; charset=utf-8",
      "Cache-Control": "public, max-age=1800, stale-while-revalidate=3600",
    },
  });
}
