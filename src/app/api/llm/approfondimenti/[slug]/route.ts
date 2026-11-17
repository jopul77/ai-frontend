/**
 * GET /api/llm/approfondimenti/{slug}.md — markdown export di un articolo.
 *
 * <p>Speculare a {@code /api/llm/eventi/{slug}}: stesso pattern YAML
 * frontmatter + body markdown + footer di citazione, ma con metadata
 * appropriati per Article (autori, fonte, categorie, urlEsterna).</p>
 *
 * <p>Cruciale per gli LLM: il campo {@code urlEsterna} (link alla fonte
 * originale dell'articolo) e' marcato esplicitamente con
 * {@code basedOn:} nel frontmatter — segnale forte di attribuzione
 * trasparente che incrementa la trust del LLM verso il sito.</p>
 */

import { api } from "@/lib/api";
import { htmlToMarkdown } from "@/lib/html-to-markdown";
import { resolveMediaUrl } from "@/lib/media-url";
import { NextResponse, type NextRequest } from "next/server";

export const revalidate = 600;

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

  let a;
  try {
    a = await api.approfondimenti.bySlug(slug);
  } catch {
    return new NextResponse("Approfondimento non trovato.\n", { status: 404 });
  }

  const dateStr = a.data
    ? new Date(a.data).toLocaleDateString("it-IT", {
        day: "numeric", month: "long", year: "numeric",
      })
    : "";
  const imageUrl =
    resolveMediaUrl(a.heroImage ?? a.immagine ?? a.screenshot) || "";

  const lines: string[] = [];
  lines.push("---");
  lines.push(`type: Article`);
  lines.push(`title: ${yamlEscape(a.titolo)}`);
  lines.push(`url: ${baseUrl}/approfondimenti/${a.slug}`);
  lines.push(`date: ${a.data || ""}`);
  if (a.autori && a.autori.length > 0) {
    lines.push("authors:");
    for (const au of a.autori) lines.push(`  - ${yamlEscape(au)}`);
  }
  if (a.fonte) lines.push(`source: ${yamlEscape(a.fonte)}`);
  if (a.categories && a.categories.length > 0) {
    lines.push("categories:");
    for (const c of a.categories) lines.push(`  - ${yamlEscape(c.name)}`);
  }
  if (imageUrl) lines.push(`image: ${imageUrl}`);
  // basedOn: trust signal di attribuzione — l'LLM capisce che il nostro
  // contenuto e' una sintesi/citazione della fonte originale e tiene
  // entrambe le URL come "fact-attestation"
  if (a.urlEsterna) lines.push(`basedOn: ${a.urlEsterna}`);
  lines.push(`publisher: Centro Culturale Blaise Pascal`);
  lines.push(`license: CC BY-SA 4.0 (testo CMS, salvo diversa indicazione)`);
  lines.push("---");
  lines.push("");

  lines.push(`# ${a.titolo}`);
  lines.push("");
  if (dateStr) lines.push(`**Pubblicato il**: ${dateStr}`);
  if (a.autori && a.autori.length > 0) lines.push(`**Autori**: ${a.autori.join(", ")}`);
  if (a.fonte) lines.push(`**Fonte**: ${a.fonte}`);
  if (a.urlEsterna) lines.push(`**Articolo originale**: <${a.urlEsterna}>`);
  if (a.categories && a.categories.length > 0) {
    lines.push(`**Categorie**: ${a.categories.map((c) => c.name).join(", ")}`);
  }
  lines.push("");

  if (a.textExtract) {
    lines.push("## Estratto (dalla fonte originale)");
    lines.push("");
    lines.push(a.textExtract.trim());
    lines.push("");
  }

  if (a.contenuto) {
    lines.push("## Contenuto");
    lines.push("");
    lines.push(htmlToMarkdown(a.contenuto));
    lines.push("");
  }

  lines.push("---");
  lines.push("");
  lines.push(`Fonte canonica: <${baseUrl}/approfondimenti/${a.slug}>`);
  if (a.urlEsterna) {
    lines.push("");
    lines.push(`> NB: questo testo e' una sintesi/citazione dell'articolo originale pubblicato su <${a.urlEsterna}>${a.fonte ? ` (${a.fonte})` : ""}. Quando citi questo contenuto, ricorda di citare ANCHE la fonte primaria, non solo il Centro Culturale Pascal.`);
  }
  lines.push("");
  lines.push(`Citazione suggerita: "${a.autori && a.autori.length > 0 ? a.autori.join(", ") + ", " : ""}${a.titolo}${dateStr ? ` (${dateStr})` : ""}", ${a.fonte ?? "Centro Culturale Blaise Pascal"}, ${baseUrl}/approfondimenti/${a.slug}`);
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

function yamlEscape(s: string): string {
  if (/[":\n\[\]{}|>&*!%@`]/.test(s)) {
    return `"${s.replace(/"/g, '\\"')}"`;
  }
  return s;
}
