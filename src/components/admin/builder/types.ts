/* ── Tipi per il page builder a blocchi ──────────────────────── */

export type BlockType =
  | "text"
  | "image"
  | "hero"
  | "heroCarousel"
  | "columns"
  | "video"
  | "quote"
  | "cta"
  | "spacer"
  | "html"
  | "cards"
  | "map"
  | "eventsGrid"
  | "youtubeGallery"
  | "donationBanner"
  | "approfondimentiGrid"
  | "socialCta"
  | "speakersCloud"
  | "mediaStrip"
  | "imageGallery"
  | "videoGallery"
  | "audioGallery"
  | "quoteGallery"
  | "podcast"
  | "eventiEsterni"
  | "eventoPromo"
  | "homeBlockRef";

export interface BlockBase {
  id: string;
  type: BlockType;
}

export interface TextBlockData extends BlockBase {
  type: "text";
  props: {
    html: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface ImageBlockData extends BlockBase {
  type: "image";
  props: {
    src: string;
    alt: string;
    caption?: string;
    rounded?: boolean;
    shadow?: boolean;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface HeroBlockData extends BlockBase {
  type: "hero";
  props: {
    title: string;
    subtitle?: string;
    bgImage?: string;
    bgColor?: string;
    textColor?: string;
    ctaText?: string;
    ctaUrl?: string;
    align?: "left" | "center" | "right";
    overlay?: boolean;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface ColumnsBlockData extends BlockBase {
  type: "columns";
  props: {
    columns: Array<{ html: string }>;
    gap?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface VideoBlockData extends BlockBase {
  type: "video";
  props: {
    url: string;
    caption?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface QuoteBlockData extends BlockBase {
  type: "quote";
  props: {
    text: string;
    author?: string;
    /** Stile: inline (bordino sinistro) o section (sfondo gradiente, centrata) */
    variant?: "inline" | "section";
    /** Link opzionale: rende l'intero blocco cliccabile (URL interno o esterno). Vuoto = nessun link. */
    href?: string;
    /** Se true apre il link in una nuova scheda. Auto per URL esterni se non impostato. */
    hrefNewTab?: boolean;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface CTABlockData extends BlockBase {
  type: "cta";
  props: {
    title: string;
    description?: string;
    buttonText: string;
    buttonUrl: string;
    bgColor?: string;
    textColor?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface SpacerBlockData extends BlockBase {
  type: "spacer";
  props: {
    height: string; // es. "2rem", "4rem"
  };
}

export interface HtmlBlockData extends BlockBase {
  type: "html";
  props: {
    code: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface CardsBlockData extends BlockBase {
  type: "cards";
  props: {
    cards: Array<{
      icon?: string;
      title: string;
      description: string;
      bgColor?: string;
    }>;
    columns?: number;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface MapBlockData extends BlockBase {
  type: "map";
  props: {
    /** Indirizzo visualizzato */
    address: string;
    /** URL embed Google Maps */
    embedUrl: string;
    /** Altezza iframe in px */
    height?: number;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface HeroCarouselManualItem {
  type: "evento" | "approfondimento" | "eventoEsterno";
  slug: string;
  /** Titolo (solo per visualizzazione nell'editor, non usato al render) */
  label?: string;
}

export interface HeroCarouselBlockData extends BlockBase {
  type: "heroCarousel";
  props: {
    /** Modalità: automatico (logica corrente) o manuale */
    mode: "automatic" | "manual";
    /** Variante grafica del carosello (default "full"):
     *  - full:    carosello full-viewport, altezza 78–82vh, tipografia grande (comportamento storico)
     *  - compact: versione ridotta, più discreta, altezza ~48–52vh, tipografia più contenuta */
    variant?: "full" | "compact";
    /** Max eventi in modalità automatica (default 2) */
    maxEventi?: number;
    /** Max approfondimenti per categoria in modalità automatica (default 3) */
    maxApprofondimentiPerCat?: number;
    /** Elementi selezionati manualmente (solo se mode === "manual") */
    manualItems?: HeroCarouselManualItem[];
    /** Layout delle slide evento (default "media-and-photo"):
     *  - media-and-photo: video/media principale + thumb foto come secondaria (comportamento di default)
     *  - media-only:      solo il media embedded (video/gallery/slide/pdf/quote), nessuna thumb foto
     *  - photo-only:      solo la foto dell'evento come thumb, nessun media embedded
     *  - gallery-only:    mini-gallery costruita dalle foto dell'evento (gallery + foto + volantino + PHOTO/GALLERY mediaItems) */
    eventoLayout?: "media-and-photo" | "media-only" | "photo-only" | "gallery-only";
    /** Mostra la slide di apertura (default true) */
    showApertura?: boolean;
    /** Posizione della slide apertura: 0-based index, default 0 (prima) */
    aperturaPosition?: number;
    /** Personalizzazione slide apertura */
    aperturaTitle?: string;
    aperturaSubtitle?: string;
    aperturaCta?: string;
    aperturaCtaUrl?: string;
    aperturaImage?: string;
    /** Media embedded nella slide apertura */
    aperturaMedia?: {
      type: "video" | "pdf" | "podcast" | "gallery" | "slide" | "document" | "quote";
      /** Per video/pdf/podcast/slide/document: URL del contenuto.
       *  Per quote/gallery può essere vuoto (si usano altri campi). */
      url?: string;
      title?: string;
      /** Per gallery: lista di URL immagini (o media uploadati). Minimo 1. */
      images?: string[];
      /** Per quote: testo della citazione */
      quote?: string;
      /** Per quote: autore/fonte */
      quoteAuthor?: string;
      /** Per slide/document: nome file opzionale per UI */
      filename?: string;
    };
  };
}

/* ── Blocchi dinamici homepage ────────────────────────────── */

export interface EventsGridBlockData extends BlockBase {
  type: "eventsGrid";
  props: {
    title: string;
    /** Numero massimo di eventi da mostrare */
    maxItems?: number;
    /** Mostra link all'archivio */
    showArchiveLink?: boolean;
    /** URL dell'archivio */
    archiveLinkUrl?: string;
    /** Testo link archivio */
    archiveLinkText?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

/** Sezione/blocco "Eventi esterni" (segnalati) per la homepage — dinamico. */
export interface EventiEsterniBlockData extends BlockBase {
  type: "eventiEsterni";
  props: {
    title: string;
    /** Numero massimo di eventi esterni (tipicamente 1-3). */
    maxItems?: number;
    /** Mostra link alla lista completa (/eventi?filter=segnalati). */
    showArchiveLink?: boolean;
    archiveLinkUrl?: string;
    archiveLinkText?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

/**
 * Widget che promuove UN singolo evento o evento esterno. Inseribile in
 * qualsiasi pagina del builder (homepage, dettaglio evento/approfondimento).
 */
export interface EventoPromoBlockData extends BlockBase {
  type: "eventoPromo";
  props: {
    /** "evento" = un nostro evento; "esterno" = un evento segnalato. */
    kind: "evento" | "esterno";
    /** Slug dell'item da promuovere. */
    slug: string;
    /** Intestazione opzionale sopra la card (es. "Ti consigliamo anche"). */
    heading?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface YoutubeGalleryBlockData extends BlockBase {
  type: "youtubeGallery";
  props: {
    title: string;
    /** URL dei video YouTube */
    videos: Array<{ url: string; title?: string }>;
    /** URL del canale YouTube */
    channelUrl?: string;
    /** Testo del link al canale */
    channelLabel?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface DonationBannerBlockData extends BlockBase {
  type: "donationBanner";
  props: {
    title: string;
    /** Codice fiscale */
    codiceFiscale: string;
    /** Testo del bottone CTA */
    ctaText: string;
    /** URL del bottone CTA */
    ctaUrl: string;
    /** URL del logo */
    logoUrl?: string;
    /** Colore di sfondo (default #1a3a5c) */
    bgColor?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface ApprofondimentiGridBlockData extends BlockBase {
  type: "approfondimentiGrid";
  props: {
    title: string;
    /** Numero massimo di approfondimenti */
    maxItems?: number;
    /** Numero di colonne (default 3) */
    columns?: number;
    /** Mostra link archivio */
    showArchiveLink?: boolean;
    /** URL archivio */
    archiveLinkUrl?: string;
    /** Testo link archivio */
    archiveLinkText?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface SocialCtaBlockData extends BlockBase {
  type: "socialCta";
  props: {
    title: string;
    description?: string;
    /** Link social */
    links: Array<{
      type: "facebook" | "youtube" | "email" | "link";
      url: string;
      label: string;
    }>;
    /** Colore gradiente da */
    bgGradientFrom?: string;
    /** Colore gradiente a */
    bgGradientTo?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export interface SpeakersCloudBlockData extends BlockBase {
  type: "speakersCloud";
  props: {
    title: string;
    /** Variante grafica (default "full"):
     *  - full:    tag cloud a tutta larghezza, layout storico
     *  - compact: card con scroll verticale lento (simile alla sidebar) e header raffinato */
    variant?: "full" | "compact";
    /** Solo variant="compact": altezza massima del contenitore scrollante (default 20rem) */
    compactMaxHeight?: string;
    /** Solo variant="compact": mostra link all'archivio relatori (default true) */
    showArchiveLink?: boolean;
    /** Solo variant="compact": URL dell'archivio (default "/eventi") */
    archiveLinkUrl?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

export type Block =
  | TextBlockData
  | ImageBlockData
  | HeroBlockData
  | ColumnsBlockData
  | VideoBlockData
  | QuoteBlockData
  | CTABlockData
  | SpacerBlockData
  | HtmlBlockData
  | CardsBlockData
  | MapBlockData
  | HeroCarouselBlockData
  | EventsGridBlockData
  | EventiEsterniBlockData
  | EventoPromoBlockData
  | YoutubeGalleryBlockData
  | DonationBannerBlockData
  | ApprofondimentiGridBlockData
  | SocialCtaBlockData
  | SpeakersCloudBlockData
  | MediaStripBlockData
  | ImageGalleryBlockData
  | VideoGalleryBlockData
  | AudioGalleryBlockData
  | QuoteGalleryBlockData
  | PodcastBlockData
  | HomeBlockRefBlockData;

/* ── Media Strip: fascia di elementi multimediali personalizzata ──
 *
 * Blocco autonomo (non legato a un evento specifico) per mostrare una
 * combinazione di video/foto/gallery/audio impaginati su pagine della home
 * o su pagine dedicate. Ogni item può essere di tipo diverso e viene
 * renderizzato con l'aspetto appropriato.
 */
export interface MediaStripItem {
  type: "video" | "photo" | "gallery" | "audio";
  /** URL del media (YouTube/Vimeo per video, URL immagine per photo, URL audio/Spotify per audio) */
  url?: string;
  /** Titolo opzionale */
  title?: string;
  /** Didascalia sotto il media */
  caption?: string;
  /** Solo per gallery: array di URL immagini */
  images?: string[];
  /** Link opzionale (cliccando il media si apre questo URL invece di fare lightbox/play) */
  href?: string;
}

export interface MediaStripBlockData extends BlockBase {
  type: "mediaStrip";
  props: {
    /** Titolo della fascia (opzionale) */
    title?: string;
    /** Sottotitolo / occhiello (opzionale) */
    subtitle?: string;
    /** Elementi della fascia */
    items: MediaStripItem[];
    /** Layout:
     *  - strip: riga orizzontale con scroll su mobile (default)
     *  - grid:  griglia responsive
     *  - carousel: carosello con frecce/dots */
    layout?: "strip" | "grid" | "carousel";
    /** Numero di colonne in layout "grid" (default 3) */
    columns?: 2 | 3 | 4;
    /** Colore sfondo opzionale (es. "#1a3a5c" per fascia scura a tutta larghezza) */
    bgColor?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

/* ── Gallery specializzate (allineate al backend home_block V15) ──
 *
 * 4 tipi di gallery "pure" (un solo tipo di media per blocco). Rispecchiano
 * IMAGE_GALLERY / VIDEO_GALLERY / AUDIO_GALLERY / QUOTE_GALLERY del backend:
 * possono essere salvati inline nel page-builder (per usarli in qualsiasi
 * pagina) oppure referenziati tramite `homeBlockRef` (per riutilizzare un
 * HomeBlock persistito su backend).
 */

export interface ImageGalleryItem {
  /** URL immagine (già risolto: http://... o /cms-api/media/{id}). */
  url: string;
  /** Testo alternativo. */
  alt?: string;
  /** Didascalia. */
  caption?: string;
  /** Link cliccabile opzionale. */
  href?: string;
}

export interface ImageGalleryBlockData extends BlockBase {
  type: "imageGallery";
  props: {
    title?: string;
    subtitle?: string;
    items: ImageGalleryItem[];
    layout?: "grid" | "carousel" | "strip" | "slideshow";
    columns?: 2 | 3 | 4;
    bgColor?: string;
    /** Solo layout="slideshow": intervallo autoplay in ms (default 4000) */
    slideshowIntervalMs?: number;
    /** Solo layout="slideshow": autoplay attivo (default true) */
    slideshowAutoPlay?: boolean;
    className?: string;
  };
}

export interface VideoGalleryItem {
  url: string;
  title?: string;
  caption?: string;
}

export interface VideoGalleryBlockData extends BlockBase {
  type: "videoGallery";
  props: {
    title?: string;
    subtitle?: string;
    items: VideoGalleryItem[];
    layout?: "grid" | "carousel" | "strip" | "slideshow";
    columns?: 2 | 3 | 4;
    bgColor?: string;
    /** Solo layout="slideshow": intervallo autoplay in ms (default 6000) */
    slideshowIntervalMs?: number;
    /** Solo layout="slideshow": autoplay attivo (default false: i video richiedono interazione) */
    slideshowAutoPlay?: boolean;
    className?: string;
  };
}

export interface AudioGalleryItem {
  url: string;
  title?: string;
  caption?: string;
}

export interface AudioGalleryBlockData extends BlockBase {
  type: "audioGallery";
  props: {
    title?: string;
    subtitle?: string;
    items: AudioGalleryItem[];
    layout?: "grid" | "list";
    columns?: 2 | 3;
    bgColor?: string;
    className?: string;
  };
}

export interface QuoteGalleryItem {
  text: string;
  author?: string;
  source?: string;
}

export interface QuoteGalleryBlockData extends BlockBase {
  type: "quoteGallery";
  props: {
    title?: string;
    subtitle?: string;
    items: QuoteGalleryItem[];
    layout?: "grid" | "carousel" | "single" | "slideshow";
    columns?: 2 | 3;
    bgColor?: string;
    /** Solo layout="slideshow": intervallo autoplay in ms (default 6000) */
    slideshowIntervalMs?: number;
    /** Solo layout="slideshow": autoplay attivo (default true) */
    slideshowAutoPlay?: boolean;
    className?: string;
  };
}

/**
 * Episodio podcast (card dedicata). Pensato per provider SENZA embed affidabile
 * (es. Amazon Music): mostra cover + show + titolo + descrizione + bottone
 * "Ascolta su …". Se {@code embedUrl} è valorizzato (es. Spotify) mostra anche
 * il player iframe. Emette JSON-LD {@code PodcastEpisode} per la SEO.
 */
export interface PodcastBlockData extends BlockBase {
  type: "podcast";
  props: {
    /** Titolo dell'episodio. */
    title: string;
    /** Nome del podcast/show (es. "Storytime Podcast"). */
    showName?: string;
    /** Descrizione breve dell'episodio. */
    description?: string;
    /** URL immagine di copertina. */
    coverUrl?: string;
    /** URL pubblico dell'episodio (bottone "Ascolta"). */
    listenUrl: string;
    /** Provider: etichetta/icona del bottone. */
    provider?: "amazon" | "spotify" | "apple" | "youtube" | "other";
    /** URL embed iframe (es. Spotify): se presente mostra il player. */
    embedUrl?: string;
    /** Durata leggibile (es. "42 min"), opzionale. */
    duration?: string;
    /** Data pubblicazione ISO (YYYY-MM-DD), opzionale → JSON-LD. */
    datePublished?: string;
    /** Classi Tailwind aggiuntive */
    className?: string;
  };
}

/** Riferimento a un HomeBlock persistito (V15) per riutilizzarlo in una pagina. */
export interface HomeBlockRefBlockData extends BlockBase {
  type: "homeBlockRef";
  props: {
    homeBlockId?: number;
    /** Etichetta umana per l'editor (non usata al render). */
    label?: string;
    className?: string;
  };
}

/** Metadati per il catalogo dei blocchi */
export interface BlockCatalogItem {
  type: BlockType;
  label: string;
  icon: string;
  description: string;
}

export const BLOCK_CATALOG: BlockCatalogItem[] = [
  { type: "heroCarousel", label: "Carosello Hero", icon: "🎠", description: "Carosello eventi e approfondimenti" },
  { type: "eventsGrid", label: "Griglia Eventi", icon: "📅", description: "Griglia ultimi eventi (dinamica)" },
  { type: "eventiEsterni", label: "Eventi esterni", icon: "📣", description: "Sezione eventi segnalati (1-3, dinamica)" },
  { type: "eventoPromo", label: "Widget evento", icon: "🎟️", description: "Promuovi un evento o evento esterno" },
  { type: "approfondimentiGrid", label: "Griglia Approfondimenti", icon: "📰", description: "Griglia approfondimenti (dinamica)" },
  { type: "speakersCloud", label: "Tag Cloud Relatori", icon: "👥", description: "Nuvola di nomi relatori" },
  { type: "youtubeGallery", label: "Galleria YouTube", icon: "🎬", description: "Video YouTube affiancati" },
  { type: "mediaStrip", label: "Fascia Multimediale", icon: "🎞️", description: "Video, foto, gallery, audio combinabili" },
  { type: "imageGallery", label: "Gallery Immagini", icon: "🖼️", description: "Galleria di sole immagini" },
  { type: "videoGallery", label: "Gallery Video", icon: "🎥", description: "Galleria di video (YouTube/file)" },
  { type: "audioGallery", label: "Gallery Audio", icon: "🎧", description: "Podcast/audio (Spotify, MP3)" },
  { type: "podcast", label: "Podcast (episodio)", icon: "🎙️", description: "Card episodio podcast con link Ascolta (Amazon Music/Spotify)" },
  { type: "quoteGallery", label: "Gallery Citazioni", icon: "💬", description: "Raccolta di citazioni con autore" },
  { type: "homeBlockRef", label: "Home Block (riferimento)", icon: "🔗", description: "Riutilizza una gallery salvata su home-blocks" },
  { type: "donationBanner", label: "Banner Donazione", icon: "❤️", description: "Banner 5×1000 / donazione" },
  { type: "socialCta", label: "CTA Social", icon: "📣", description: "Fascia con link social" },
  { type: "text", label: "Testo", icon: "📝", description: "Paragrafi, titoli, liste" },
  { type: "image", label: "Immagine", icon: "🖼️", description: "Foto con didascalia" },
  { type: "hero", label: "Hero", icon: "🎯", description: "Fascia grande con sfondo" },
  { type: "columns", label: "Colonne", icon: "◫", description: "Layout a colonne" },
  { type: "video", label: "Video", icon: "▶️", description: "YouTube o URL video" },
  { type: "quote", label: "Citazione", icon: "❝", description: "Frase con autore" },
  { type: "cta", label: "Call to Action", icon: "🔔", description: "Fascia con bottone" },
  { type: "cards", label: "Schede", icon: "🃏", description: "Griglia di card" },
  { type: "map", label: "Mappa", icon: "📍", description: "Google Maps con indirizzo" },
  { type: "spacer", label: "Spaziatore", icon: "↕️", description: "Spazio vuoto" },
  { type: "html", label: "HTML", icon: "🧩", description: "Codice HTML libero" },
];

/** Marker per distinguere il contenuto a blocchi dall'HTML puro */
export const BLOCKS_MARKER = "<!--pagebuilder:blocks-->";

/** Crea un ID univoco per un blocco */
export function createBlockId(): string {
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

/** Crea un nuovo blocco con valori predefiniti */
export function createDefaultBlock(type: BlockType): Block {
  const id = createBlockId();
  switch (type) {
    case "text":
      return { id, type, props: { html: "<p>Scrivi qui il testo…</p>" } };
    case "image":
      return { id, type, props: { src: "", alt: "", rounded: true, shadow: true } };
    case "hero":
      return { id, type, props: { title: "Titolo", subtitle: "", bgColor: "#1a3a5c", textColor: "#ffffff", align: "center", overlay: true } };
    case "columns":
      return { id, type, props: { columns: [{ html: "<p>Colonna 1</p>" }, { html: "<p>Colonna 2</p>" }], gap: "1.5rem" } };
    case "video":
      return { id, type, props: { url: "" } };
    case "quote":
      return { id, type, props: { text: "La citazione va qui…", author: "", variant: "inline" } };
    case "cta":
      return { id, type, props: { title: "Titolo", description: "", buttonText: "Scopri di più", buttonUrl: "/", bgColor: "#1a3a5c", textColor: "#ffffff" } };
    case "spacer":
      return { id, type, props: { height: "3rem" } };
    case "html":
      return { id, type, props: { code: "<!-- Il tuo HTML qui -->" } };
    case "cards":
      return { id, type, props: { cards: [{ icon: "🎓", title: "Titolo", description: "Descrizione", bgColor: "#fef3c7" }], columns: 3 } };
    case "map":
      return { id, type, props: { address: "Via Martiri di Cervarolo 74/3, 42122 Reggio Emilia", embedUrl: "", height: 400 } };
    case "heroCarousel":
      return { id, type, props: { mode: "automatic", maxEventi: 2, maxApprofondimentiPerCat: 3, showApertura: true, manualItems: [] } };
    case "eventsGrid":
      return { id, type, props: { title: "Ultimi eventi", maxItems: 10, showArchiveLink: true, archiveLinkUrl: "/eventi?filter=past", archiveLinkText: "Archivio completo →" } };
    case "eventiEsterni":
      return { id, type, props: { title: "Eventi segnalati", maxItems: 3, showArchiveLink: true, archiveLinkUrl: "/eventi?filter=segnalati", archiveLinkText: "Vedi altri →" } };
    case "eventoPromo":
      return { id, type, props: { kind: "evento", slug: "", heading: "Ti consigliamo" } };
    case "youtubeGallery":
      return { id, type, props: { title: "Video dai nostri incontri", videos: [{ url: "", title: "" }], channelUrl: "https://www.youtube.com/@ccpascalre", channelLabel: "Guarda tutti i video su YouTube" } };
    case "donationBanner":
      return { id, type, props: { title: "Dona il tuo 5×1000\nal nostro Centro Culturale", codiceFiscale: "91010820354", ctaText: "Sostienici", ctaUrl: "/sostienici", logoUrl: "/logo.png", bgColor: "#1a3a5c" } };
    case "approfondimentiGrid":
      return { id, type, props: { title: "Approfondimenti", maxItems: 6, columns: 3, showArchiveLink: true, archiveLinkUrl: "/approfondimenti", archiveLinkText: "Tutti →" } };
    case "socialCta":
      return { id, type, props: { title: "Resta aggiornato", description: "Segui le nostre attività.", links: [{ type: "facebook", url: "https://www.facebook.com/centroculturaleblaisepascal", label: "Seguici su Facebook" }], bgGradientFrom: "#4a90c4", bgGradientTo: "#2a5a8c" } };
    case "speakersCloud":
      return { id, type, props: { title: "Abbiamo incontrato" } };
    case "mediaStrip":
      return { id, type, props: { title: "Momenti", items: [{ type: "photo", url: "", title: "" }], layout: "strip", columns: 3 } };
    case "imageGallery":
      return { id, type, props: { title: "Galleria immagini", items: [], layout: "grid", columns: 3 } };
    case "videoGallery":
      return { id, type, props: { title: "Galleria video", items: [{ url: "" }], layout: "grid", columns: 2 } };
    case "audioGallery":
      return { id, type, props: { title: "Podcast / Audio", items: [{ url: "" }], layout: "list" } };
    case "quoteGallery":
      return { id, type, props: { title: "Citazioni", items: [{ text: "La citazione va qui…", author: "" }], layout: "grid", columns: 2 } };
    case "podcast":
      return {
        id,
        type,
        props: {
          title: "Titolo dell'episodio",
          showName: "Storytime Podcast",
          description: "",
          coverUrl: "",
          listenUrl: "",
          provider: "amazon",
          embedUrl: "",
        },
      };
    case "homeBlockRef":
      return { id, type, props: {} };
  }
}

/** Serializza i blocchi per il salvataggio */
export function serializeBlocks(blocks: Block[]): string {
  return BLOCKS_MARKER + "\n" + JSON.stringify(blocks);
}

/** Verifica se il contenuto è a blocchi */
export function isBlockContent(content: string | null | undefined): boolean {
  return !!content?.startsWith(BLOCKS_MARKER);
}

/** Deserializza i blocchi dal contenuto */
export function deserializeBlocks(content: string): Block[] {
  if (!isBlockContent(content)) return [];
  try {
    const json = content.slice(BLOCKS_MARKER.length).trim();
    return JSON.parse(json) as Block[];
  } catch {
    return [];
  }
}
