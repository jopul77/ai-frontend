import { api } from "@/lib/api";
import { PageRenderer } from "@/components/PageRenderer";
import { serializeBlocks, deserializeBlocks, isBlockContent } from "@/components/admin/builder/types";
import { getDefaultBlocks } from "@/lib/default-page-blocks";
import { buildVideoObject } from "@/lib/structured-data";
import { youtubeIdOf, youtubeThumbnail } from "@/lib/youtube";
import JsonLd from "@/components/JsonLd";
import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/site";
import { themeOf } from "@/lib/theme";
import { ConsigliereHome } from "@/themes/consigliere/Home";

export const revalidate = 60;

/**
 * SEO-FIX (target query "cultura Reggio Emilia"):
 *   La root layout metadata aveva un title generico "Centro Culturale Blaise
 *   Pascal - Reggio Emilia" — corretto per branded queries ma poco efficace
 *   per query generiche locali tipo "cultura reggio emilia", "eventi culturali
 *   reggio emilia". generateMetadata override sulla home page mette keyword
 *   target nel title + description.
 *
 *   NB: il template "%s — CC Blaise Pascal" della root layout NON viene
 *   applicato qui perche' usiamo title come stringa (assoluta). Cosi'
 *   Google vede il titolo intero ottimizzato per local SEO.
 */
const DEFAULT_METADATA: Metadata = {
  // Title scelto editorialmente — branded prima della keyword (preferenza
  // del Centro). La query "Pascal Reggio Emilia" e' comunque rinforzata
  // via alternateName + knowsAbout + keywords nello schema.org Organization
  // (vedi src/lib/structured-data.ts) e nella description qui sotto.
  title: "Centro Culturale Blaise Pascal — Cultura a Reggio Emilia dal 1986",
  description:
    "Pascal Reggio Emilia: eventi culturali, conferenze, incontri e approfondimenti. " +
    "Il Centro Culturale Blaise Pascal e' dal 1986 un luogo dove cultura, fede e " +
    "ragione si incontrano per dare un giudizio originale sulla realta'.",
  alternates: { canonical: "/" },
};

/** Default title per i video raccolti dall'albero blocchi della home. */
const DEFAULT_VIDEO_TITLE = "Video Centro Culturale Blaise Pascal";

type AnyBlock = { type: string; props?: Record<string, unknown> };

/** Crea un VideoObject e lo accumula in {@code out} se l'URL e' un YouTube
 *  valido e non gia' visto. Estratto per ridurre la complessita' ciclomatica
 *  di {@link collectVideoLds}. */
function pushVideoIfYoutube(
  rawUrl: unknown,
  title: string,
  seen: Set<string>,
  out: ReturnType<typeof buildVideoObject>[],
) {
  if (typeof rawUrl !== "string" || !rawUrl) return;
  const id = youtubeIdOf(rawUrl);
  if (!id || seen.has(id)) return;
  seen.add(id);
  out.push(buildVideoObject({
    videoId: id,
    title,
    description: title,
    thumbnailUrl: youtubeThumbnail(rawUrl, "hq")
      || `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
    watchUrl: `https://ccpascal.it/video/${id}`,
  }));
}

/** Estrae VideoObject schema da un singolo blocco. Helper per
 *  {@link collectVideoLds} — un caso per tipo blocco. */
function pushVideosFromBlock(
  b: AnyBlock,
  seen: Set<string>,
  out: ReturnType<typeof buildVideoObject>[],
) {
  if (!b?.props) return;
  if (b.type === "video") {
    pushVideoIfYoutube(b.props.url, (b.props.caption as string) || DEFAULT_VIDEO_TITLE, seen, out);
    return;
  }
  if (b.type === "heroCarousel") {
    const items = (b.props.items || b.props.manualItems) as Array<Record<string, unknown>> | undefined;
    if (!Array.isArray(items)) return;
    for (const it of items) {
      if (it?.type === "video") {
        pushVideoIfYoutube(it.url, (it.title as string) || DEFAULT_VIDEO_TITLE, seen, out);
      }
    }
    return;
  }
  if (b.type === "youtubeGallery") {
    const videos = b.props.videos as Array<Record<string, unknown>> | undefined;
    if (!Array.isArray(videos)) return;
    for (const v of videos) {
      pushVideoIfYoutube(v?.url, (v?.title as string) || DEFAULT_VIDEO_TITLE, seen, out);
    }
  }
}

/** Walk dei blocchi homepage per raccogliere i VideoObject JSON-LD da
 *  emettere — uno per ogni YouTube video embeddato (video standalone,
 *  heroCarousel items, YouTube gallery). Vedi commento nel callsite per
 *  il razionale SEO Discover. */
function collectVideoLds(content: string): ReturnType<typeof buildVideoObject>[] {
  if (!isBlockContent(content)) return [];
  const seen = new Set<string>();
  const out: ReturnType<typeof buildVideoObject>[] = [];
  const blocks = deserializeBlocks(content) as unknown as AnyBlock[];
  for (const b of blocks) {
    pushVideosFromBlock(b, seen, out);
  }
  return out;
}

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteProfile();
  if (themeOf(site) === "default") return DEFAULT_METADATA;
  return {
    title: site.description ? `${site.name} — ${site.description}` : site.name,
    description: site.description || undefined,
    alternates: { canonical: "/" },
  };
}

export default async function HomePage() {
  const site = await getSiteProfile();
  if (themeOf(site) === "consigliere") {
    return <ConsigliereHome site={site} />;
  }

  let content: string | null = null;

  try {
    const page = await api.pages.bySlug("homepage");
    if (page.content?.trim()) {
      content = page.content;
    }
  } catch {
    // Pagina non trovata o backend offline — usa i blocchi predefiniti
  }

  if (!content) {
    content = serializeBlocks(getDefaultBlocks("homepage"));
  }

  // SEO-FIX (Google SC "Video non si trova su una pagina di visualizzazione"):
  //   walk blocks tree per raccogliere TUTTI i video YouTube embeddati sulla
  //   home (HeroCarousel items type=video, blocchi Video standalone, YouTube
  //   gallery), e emettere VideoObject schema per ciascuno con
  //   contentUrl → /video/{id} (la nostra canonical "watch page"). Senza
  //   questo, Google vede gli iframe ma non li indicizza come risultati video.
  //   Logica estratta in {@link collectVideoLds} per tenere bassa la
  //   complessita' ciclomatica di HomePage (sonar:S3776).
  const videoLds = collectVideoLds(content);

  return (
    <div className="home-snap-container -mx-4 sm:-mx-6 -mt-8 sm:-mt-10">
      {videoLds.map((vld, i) => (
        <JsonLd key={vld["@id"] as string} data={vld} id={vld["@id"] as string} />
      ))}
      {/* SEO-FIX: h1 semantico per la home con keyword target "cultura
          Reggio Emilia". Marcato sr-only perche' la home gia' ha un hero
          carousel come elemento visivo dominante (decisione editoriale);
          aggiungere un h1 visibile creerebbe duplicazione di branding.
          sr-only e' visibile a Google e screen reader, invisibile a vista
          (best practice quando il design prevede un hero senza H1
          esplicito). NB: ogni pagina interna sostituisce questo con il
          proprio H1 visibile (eventi, approfondimenti, ecc.). */}
      <h1 className="sr-only">
        Centro Culturale Blaise Pascal — Cultura, conferenze e incontri a Reggio Emilia dal 1986
      </h1>
      <PageRenderer content={content} />
    </div>
  );
}
