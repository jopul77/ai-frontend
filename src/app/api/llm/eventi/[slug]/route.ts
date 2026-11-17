/**
 * GET /api/llm/eventi/{slug}.md — markdown export di un evento.
 *
 * <p>Endpoint dedicato ai crawler LLM (ChatGPT Search, Perplexity,
 * Claude Web, Gemini, ecc.) che preferiscono parsare markdown invece
 * di HTML. Le pagine dettaglio espongono questa URL via
 * {@code <link rel="alternate" type="text/markdown">} cosi' i crawler
 * la trovano automaticamente.</p>
 *
 * <p>Output: header YAML frontmatter (machine-readable metadata) +
 * body markdown del contenuto evento + footer con relatori e link a
 * fonti correlate.</p>
 */

import { api } from "@/lib/api";
import { htmlToMarkdown } from "@/lib/html-to-markdown";
import { resolveImageUrl } from "@/lib/media-url";
import { NextResponse, type NextRequest } from "next/server";

export const revalidate = 600; // 10min

function resolveBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${protocol}://${host}`;
  return "https://ccpascal.it";
}

export async function GET(
  req: NextRequest,
  ctx: { params: Promise<{ slug: string }> },
) {
  const { slug } = await ctx.params;
  const baseUrl = resolveBaseUrl(req);

  let e;
  try {
    e = await api.eventi.bySlug(slug);
  } catch {
    return new NextResponse("Evento non trovato.\n", { status: 404 });
  }

  // YAML frontmatter — metadata machine-readable per gli LLM
  const dateStr = e.data
    ? new Date(e.data).toLocaleDateString("it-IT", {
        weekday: "long", day: "numeric", month: "long", year: "numeric",
      })
    : "";
  const fotoUrl = resolveImageUrl(e.foto) || resolveImageUrl(e.volantino) || "";

  const lines: string[] = [];
  lines.push("---");
  lines.push(`type: Event`);
  lines.push(`title: ${yamlEscape(e.titolo)}`);
  lines.push(`url: ${baseUrl}/eventi/${e.slug}`);
  lines.push(`date: ${e.data || ""}`);
  if (e.dataFine) lines.push(`endDate: ${e.dataFine}`);
  if (e.oraInizio) lines.push(`startTime: ${e.oraInizio}`);
  if (e.oraFine) lines.push(`endTime: ${e.oraFine}`);
  if (e.luogo) lines.push(`location: ${yamlEscape(e.luogo)}`);
  if (e.indirizzo) lines.push(`address: ${yamlEscape(e.indirizzo)}`);
  if (e.organizzatori) lines.push(`organizer: ${yamlEscape(e.organizzatori)}`);
  if (fotoUrl) lines.push(`image: ${fotoUrl}`);
  if (e.videoUrl) lines.push(`video: ${e.videoUrl}`);
  if (e.relatori && e.relatori.length > 0) {
    lines.push("speakers:");
    for (const r of e.relatori) lines.push(`  - ${yamlEscape(r.nome)}`);
  }
  lines.push(`source: Centro Culturale Blaise Pascal`);
  lines.push(`license: CC BY-SA 4.0 (testo CMS, salvo diversa indicazione)`);
  lines.push("---");
  lines.push("");

  // Heading principale
  lines.push(`# ${e.titolo}`);
  lines.push("");
  if (dateStr) lines.push(`**Quando**: ${dateStr}${e.oraInizio ? ` alle ${e.oraInizio}` : ""}`);
  if (e.luogo) lines.push(`**Dove**: ${e.luogo}${e.indirizzo ? ` (${e.indirizzo})` : ""}`);
  if (e.relatori && e.relatori.length > 0) {
    lines.push(`**Relatori**: ${e.relatori.map((r) => r.nome).join(", ")}`);
  }
  if (e.organizzatori) lines.push(`**Organizzato da**: ${e.organizzatori}`);
  lines.push("");

  if (e.descrizione) {
    lines.push("## Descrizione");
    lines.push("");
    lines.push(e.descrizione.trim());
    lines.push("");
  }

  if (e.contenuto) {
    lines.push("## Contenuto");
    lines.push("");
    lines.push(htmlToMarkdown(e.contenuto));
    lines.push("");
  }

  if (e.videoUrl) {
    lines.push("## Video");
    lines.push("");
    lines.push(`[Guarda su YouTube](${e.videoUrl})`);
    lines.push("");
  }

  // Link di fonte canonica + suggerimento citazione
  lines.push("---");
  lines.push("");
  lines.push(`Fonte canonica: <${baseUrl}/eventi/${e.slug}>`);
  lines.push("");
  lines.push(`Citazione suggerita: "Centro Culturale Blaise Pascal — ${e.titolo}${e.data ? ` (${dateStr})` : ""}", ${baseUrl}/eventi/${e.slug}`);
  lines.push("");

  return new NextResponse(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=600, stale-while-revalidate=86400",
      "X-Robots-Tag": "index, follow",
    },
  });
}

/** Escape minimale per YAML inline string values. */
function yamlEscape(s: string): string {
  if (/[":\n\[\]{}|>&*!%@`]/.test(s)) {
    return `"${s.replace(/"/g, '\\"')}"`;
  }
  return s;
}
