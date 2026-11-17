/**
 * robots.txt — endpoint che dichiara ai crawler dove trovare il sitemap
 * e quali rotte bloccare (admin, API interne, preview drafts).
 *
 * <p>Usiamo un route handler invece di {@code app/robots.ts} (l'API
 * Next.js built-in) per poter derivare dinamicamente la base URL
 * dall'header Host della request — utile per il deploy dual-domain
 * ccpascal.it + ccpascal.cloud serviti dallo stesso build.</p>
 *
 * <p>Output esempio:</p>
 * <pre>
 * User-agent: *
 * Allow: /
 * Disallow: /admin/
 * Disallow: /api/
 * Disallow: /_next/
 *
 * Sitemap: https://ccpascal.it/sitemap.xml
 * </pre>
 */

import type { NextRequest } from "next/server";

export const revalidate = 86400; // 24h — robots cambia raramente

export async function GET(req: NextRequest) {
  const baseUrl = resolveBaseUrl(req);
  // Lista di User-agent LLM/AI bot a cui consentiamo esplicitamente
  // l'accesso. Alcuni di questi rispettano robots.txt (GPTBot, ClaudeBot,
  // Google-Extended, PerplexityBot dichiarano di farlo) — altri no, ma
  // dichiarare esplicitamente l'allow e' un segnale editoriale forte ed
  // evita ambiguita' rispetto a eventuali stack che bloccano i bot AI
  // per default (es. Cloudflare AI Bot blocking).
  //
  // Riferimenti documentazione ufficiale dei vari user-agent:
  //   - GPTBot:           https://platform.openai.com/docs/gptbot
  //   - OAI-SearchBot:    https://platform.openai.com/docs/search
  //   - ChatGPT-User:     https://platform.openai.com/docs/plugins/bot
  //   - ClaudeBot:        https://www.anthropic.com/claudebot
  //   - PerplexityBot:    https://docs.perplexity.ai/guides/bots
  //   - Google-Extended:  https://blog.google/technology/ai/google-extended-bard/
  //   - Applebot-Extended: usata da Apple Intelligence (iOS 18+)
  //   - Bytespider:       crawler di ByteDance/Doubao
  //   - DuckAssistBot:    DuckDuckGo AI Assist
  //   - meta-externalagent: Meta AI (used by Llama training)
  //   - Mistral, Cohere, You.com: non hanno user-agent ufficiale ma
  //     coprono i loro fetch col Generic User-Agent: *
  const llmBots = [
    "GPTBot",
    "OAI-SearchBot",
    "ChatGPT-User",
    "ClaudeBot",
    "Claude-Web",
    "PerplexityBot",
    "Perplexity-User",
    "Google-Extended",
    "Applebot-Extended",
    "Bytespider",
    "DuckAssistBot",
    "meta-externalagent",
    "Diffbot",
    "YouBot",
    "Bingbot",
  ];

  const body = [
    "# Centro Culturale Blaise Pascal — robots.txt",
    "# Generato dinamicamente: vedi src/app/robots.txt/route.ts",
    "",
    "# ── Regole generiche per tutti gli user-agent ──",
    "User-agent: *",
    "Allow: /",
    "",
    "# Aree admin / API / build interni: niente indicizzazione",
    "Disallow: /admin/",
    "Disallow: /api/",
    "Disallow: /_next/",
    "Disallow: /draft/",
    "Disallow: /preview/",
    "",
    "# ── Allowlist esplicita LLM / AI bot ──",
    "# Le regole sotto sono RIDONDANTI con Allow: /, ma rendono esplicito",
    "# il consenso a indicizzare e citare il sito. Importante per:",
    "#   - dichiarare la nostra postura editoriale verso l'AI training",
    "#   - sbloccare l'accesso se uno stack tipo Cloudflare blocca per default",
    "#   - aumentare la probabilita' di essere citati come fonte in",
    "#     risposte LLM (alcuni di questi user-agent considerano l'assenza",
    "#     di allow come opt-out)",
    ...llmBots.flatMap((bot) => [
      "",
      `User-agent: ${bot}`,
      "Allow: /",
      "Disallow: /admin/",
      "Disallow: /api/",
    ]),
    "",
    "# ── Indici machine-readable ──",
    "# Sitemap principale (include eventi, approfondimenti, post,",
    "# pagine CMS + video dal canale YouTube se YOUTUBE_CHANNEL_ID e' settato)",
    `Sitemap: ${baseUrl}/sitemap.xml`,
    "",
    "# News sitemap (formato Google News Sitemap 0.9 — solo approfondimenti",
    "# ultimi 48h). Submission separata per la pipeline di indexing di Google",
    "# News, indipendente dal sitemap principale.",
    `Sitemap: ${baseUrl}/news-sitemap.xml`,
    "",
    "# llms.txt: indice in markdown per crawler LLM (proposed standard",
    "# https://llmstxt.org/). Versione human-readable + machine-friendly",
    "# dei contenuti principali del sito.",
    `# Indice LLM: ${baseUrl}/llms.txt`,
    "",
  ].join("\n");

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
    },
  });
}

function resolveBaseUrl(req: NextRequest): string {
  const envUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (envUrl) return envUrl.replace(/\/+$/, "");
  const host = req.headers.get("host");
  const protocol = req.headers.get("x-forwarded-proto") ?? "https";
  if (host) return `${protocol}://${host}`;
  return "https://ccpascal.it";
}
