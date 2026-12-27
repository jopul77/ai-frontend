/**
 * Blocchi predefiniti per ogni pagina del sito.
 *
 * Quando una pagina viene aperta per la prima volta nell'editor (non ha
 * ancora contenuto nel DB), questi blocchi vengono caricati come template
 * iniziale, così l'utente vede il contenuto attuale e può modificarlo.
 */

import { type Block, createBlockId } from "@/components/admin/builder/types";

function id() { return createBlockId(); }

/* ════════════════════════════════════════════════════════════════════════
 *  HOMEPAGE
 * ════════════════════════════════════════════════════════════════════════ */
function homepageBlocks(): Block[] {
  return [
    /* 1. Hero Carousel — eventi e approfondimenti */
    {
      id: id(), type: "heroCarousel",
      props: {
        mode: "automatic" as const,
        maxEventi: 2,
        maxApprofondimentiPerCat: 3,
        showApertura: true,
        manualItems: [],
      },
    } as Block,

    /* 2. Citazione Giovanni Paolo II — sfondo gradiente crema */
    {
      id: id(), type: "quote",
      props: {
        text: "Una fede che non diventa cultura è una fede non pienamente accolta, non interamente pensata, non fedelmente vissuta.",
        author: "san Giovanni Paolo II",
        variant: "section",
      },
    },

    /* 3. Ultimi eventi — griglia 2→5 colonne con tutti gli eventi combinati */
    {
      id: id(), type: "eventsGrid",
      props: {
        title: "Ultimi eventi",
        maxItems: 10,
        showArchiveLink: true,
        archiveLinkUrl: "/eventi?filter=past",
        archiveLinkText: "Archivio completo →",
      },
    } as Block,

    /* 4. Video dai nostri incontri — 2 iframe YouTube affiancati + link canale */
    {
      id: id(), type: "youtubeGallery",
      props: {
        title: "Video dai nostri incontri",
        videos: [
          { url: "https://www.youtube.com/watch?v=HBftybx35Yg", title: "Video dal canale Centro Culturale Blaise Pascal" },
          { url: "https://www.youtube.com/watch?v=suZb-w1SZss", title: "Video dal canale Centro Culturale Blaise Pascal" },
        ],
        channelUrl: "https://www.youtube.com/@ccpascalre",
        channelLabel: "Guarda tutti i video su YouTube",
      },
    } as Block,

    /* 5. Chi siamo — layout due colonne (testo + card logo con accenti) */
    {
      id: id(), type: "columns",
      props: {
        columns: [
          {
            html: `<div class="flex flex-col h-full justify-center">
  <span class="inline-block text-[11px] sm:text-xs font-bold text-[#4a90c4] uppercase tracking-[0.2em] mb-3">Dal 1986 · Reggio Emilia</span>
  <h2 class="text-3xl sm:text-4xl lg:text-5xl font-bold text-[#1a3a5c] leading-tight mb-4">Chi siamo</h2>
  <div class="h-[3px] w-16 bg-[#4a90c4] rounded-full mb-6"></div>
  <p class="text-neutral-700 leading-relaxed text-lg mb-4">Il <strong>Centro Culturale Blaise Pascal APS</strong> nasce a Reggio Emilia nel 1986 dall'amicizia di persone che, a partire dalla propria esperienza cristiana, vogliono provare a dare un giudizio originale, profondo e vero, su tutta la realtà.</p>
  <p class="text-neutral-600 leading-relaxed mb-4">Sin dalla sua fondazione il Centro si è distinto per l'organizzazione di conferenze, convegni e incontri con personalità del mondo della cultura, della scienza, della politica e dell'economia, con l'intento di promuovere il dialogo tra fede e ragione.</p>
  <p class="text-neutral-600 leading-relaxed mb-7">L'attività è rivolta a tutti coloro che hanno a cuore la ricerca della verità e il desiderio di un confronto aperto e leale sulle grandi domande che animano la vita dell'uomo e della società.</p>
  <div>
    <a href="/chi-siamo" class="group inline-flex items-center gap-2 bg-[#1a3a5c] text-white font-semibold px-7 py-3.5 rounded-lg hover:bg-[#4a90c4] transition-all duration-200 shadow-sm hover:shadow-lg hover:-translate-y-[1px]">
      <span>Scopri di più</span>
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="transition-transform duration-200 group-hover:translate-x-1"><path d="M5 12h14M13 5l7 7-7 7"/></svg>
    </a>
  </div>
</div>`,
          },
          {
            html: `<div class="flex justify-center items-center h-full">
  <div class="relative w-full max-w-md">
    <!-- Accenti decorativi dietro la card -->
    <div class="absolute -top-4 -right-4 w-24 h-24 bg-[#4a90c4]/10 rounded-2xl blur-2xl" aria-hidden="true"></div>
    <div class="absolute -bottom-4 -left-4 w-32 h-32 bg-[#1a3a5c]/10 rounded-full blur-3xl" aria-hidden="true"></div>

    <!-- Card principale -->
    <div class="relative bg-gradient-to-br from-white via-white to-[#eff6ff] rounded-2xl shadow-xl ring-1 ring-neutral-200/70 p-8 sm:p-10">
      <div class="flex items-center justify-center py-6 sm:py-8">
        <img src="/logo.png" alt="Centro Culturale Blaise Pascal" class="w-48 sm:w-60 lg:w-64 h-auto drop-shadow-sm" />
      </div>

      <!-- Fact strip -->
      <div class="mt-6 pt-6 border-t border-neutral-200 grid grid-cols-3 gap-2 text-center">
        <div>
          <div class="text-2xl sm:text-3xl font-bold text-[#1a3a5c]">1986</div>
          <div class="text-[10px] sm:text-xs text-neutral-500 uppercase tracking-wider mt-0.5">Fondato</div>
        </div>
        <div class="border-x border-neutral-200">
          <div class="text-2xl sm:text-3xl font-bold text-[#1a3a5c]">APS</div>
          <div class="text-[10px] sm:text-xs text-neutral-500 uppercase tracking-wider mt-0.5">No profit</div>
        </div>
        <div>
          <div class="text-2xl sm:text-3xl font-bold text-[#1a3a5c]">RE</div>
          <div class="text-[10px] sm:text-xs text-neutral-500 uppercase tracking-wider mt-0.5">Reggio E.</div>
        </div>
      </div>
    </div>
  </div>
</div>`,
          },
        ],
        gap: "3rem",
        className: "max-w-7xl mx-auto px-4 sm:px-8 py-14 sm:py-20 items-center",
      },
    },

    /* 6. 5×1000 — banner blu scuro con pattern, logo, CF e CTA */
    {
      id: id(), type: "donationBanner",
      props: {
        title: "Dona il tuo 5×1000\nal nostro Centro Culturale",
        codiceFiscale: "91010820354",
        ctaText: "Sostienici",
        ctaUrl: "/sostienici",
        // Perf-FIX: usa la variante 256x256 (10 KiB) per il display 64-80px.
        // /logo.png (512x511, 25 KiB) restera' per header/footer dove serve.
        logoUrl: "/logo-128.png",
        bgColor: "#1a3a5c",
      },
    } as Block,

    /* 7. Approfondimenti — griglia 3 colonne con 6 articoli */
    {
      id: id(), type: "approfondimentiGrid",
      props: {
        title: "Approfondimenti",
        maxItems: 6,
        columns: 3,
        showArchiveLink: true,
        archiveLinkUrl: "/approfondimenti",
        archiveLinkText: "Tutti →",
      },
    } as Block,

    /* 8. Resta aggiornato — CTA gradiente blu con link social */
    {
      id: id(), type: "socialCta",
      props: {
        title: "Resta aggiornato",
        description: "Segui le nostre attività: conferenze, incontri, approfondimenti e molto altro. Non perderti i prossimi eventi del Centro Culturale.",
        links: [
          { type: "facebook" as const, url: "https://www.facebook.com/centroculturaleblaisepascal", label: "Seguici su Facebook" },
          { type: "youtube" as const, url: "https://www.youtube.com/@ccpascalre", label: "Guarda i video" },
          { type: "email" as const, url: "mailto:centroculturalepascal@gmail.com", label: "Scrivici" },
        ],
        bgGradientFrom: "#4a90c4",
        bgGradientTo: "#2a5a8c",
      },
    } as Block,

    /* 9. Abbiamo incontrato — tag cloud relatori */
    {
      id: id(), type: "speakersCloud",
      props: {
        title: "Abbiamo incontrato",
      },
    } as Block,
  ];
}

/* ════════════════════════════════════════════════════════════════════════
 *  CHI SIAMO
 * ════════════════════════════════════════════════════════════════════════ */
function chiSiamoBlocks(): Block[] {
  return [
    {
      id: id(), type: "text",
      props: {
        html: `<p class="text-lg">Il <strong>Centro Culturale Blaise Pascal APS</strong> nasce a Reggio Emilia nel 1986 dall'amicizia di persone che, a partire dalla propria esperienza cristiana, vogliono provare a dare un giudizio originale, profondo e vero, su tutta la realtà.</p>`,
      },
    },
    {
      id: id(), type: "text",
      props: {
        html: `<h2>La nostra storia</h2>
<p>Il Centro prende il nome dal grande pensatore e scienziato francese <strong>Blaise Pascal</strong> (1623–1662), genio della matematica, della fisica e della filosofia, testimone di come fede e ragione non siano nemiche, ma alleate nella ricerca della verità.</p>
<p>Dalla fondazione a oggi, il Centro ha organizzato centinaia di conferenze, convegni, dibattiti e incontri con personalità del mondo della cultura, della scienza, della politica e dell'economia, diventando un punto di riferimento per la vita culturale di Reggio Emilia e non solo.</p>`,
      },
    },
    {
      id: id(), type: "text",
      props: {
        html: `<h2>La nostra missione</h2>
<p>L'attività del centro è rivolta a tutti coloro che hanno a cuore la ricerca della verità e il desiderio di un confronto aperto e leale sulle grandi domande che animano la vita dell'uomo e della società.</p>
<p>Sin dalla sua fondazione il Centro si è distinto per l'organizzazione di conferenze, convegni e incontri con personalità del mondo della cultura, della scienza, della politica e dell'economia, con l'intento di promuovere il dialogo tra fede e ragione.</p>`,
      },
    },
    {
      id: id(), type: "text",
      props: {
        html: `<h2>I nostri ambiti</h2>
<p>Le attività del Centro spaziano attraverso diversi ambiti tematici:</p>
<ul>
<li><strong>Educazione e giovani</strong> — percorsi di formazione e incontri pensati per le nuove generazioni</li>
<li><strong>Cura della vita</strong> — riflessioni su bioetica, salute e dignità della persona</li>
<li><strong>Economia e società</strong> — dialogo su lavoro, impresa e bene comune</li>
<li><strong>Uno sguardo sul mondo</strong> — approfondimenti su geopolitica e attualità internazionale</li>
<li><strong>Cultura</strong> — arte, letteratura, musica e cinema come vie verso il vero</li>
<li><strong>Vita della Chiesa</strong> — testimonianze e riflessioni sulla fede nel mondo contemporaneo</li>
<li><strong>Reggio Emilia</strong> — attenzione al territorio e alla comunità locale</li>
</ul>`,
      },
    },
    {
      id: id(), type: "quote",
      props: {
        text: "Una fede che non diventa cultura è una fede non pienamente accolta, non interamente pensata, non fedelmente vissuta.",
        author: "san Giovanni Paolo II",
      },
    },
    {
      id: id(), type: "text",
      props: {
        html: `<h2>Associazione di Promozione Sociale</h2>
<p>Il Centro Culturale Blaise Pascal è un'<strong>Associazione di Promozione Sociale (APS)</strong> iscritta al Registro Unico Nazionale del Terzo Settore. L'associazione opera senza fini di lucro e si sostiene grazie ai contributi dei soci, dei sostenitori e del 5×1000.</p>
<p><strong>Codice Fiscale:</strong> 91010820354</p>`,
      },
    },
    {
      id: id(), type: "cta",
      props: {
        title: "Contattaci",
        description: "Se vuoi saperne di più sulle nostre attività, collaborare o semplicemente restare in contatto, scrivici!",
        buttonText: "Scrivici",
        buttonUrl: "mailto:centroculturalepascal@gmail.com",
        bgColor: "#f9fafb",
        textColor: "#1a3a5c",
      },
    },
  ];
}

/* ════════════════════════════════════════════════════════════════════════
 *  CONTATTI
 * ════════════════════════════════════════════════════════════════════════ */
function contattiBlocks(): Block[] {
  return [
    {
      id: id(), type: "html",
      props: {
        code: `<div class="grid sm:grid-cols-2 gap-6">
  <div class="bg-neutral-50 rounded-2xl p-6 sm:p-8 border border-neutral-100">
    <div class="w-12 h-12 rounded-full bg-[#1a3a5c]/10 flex items-center justify-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>
    </div>
    <h2 class="font-bold text-[#1a3a5c] text-lg mb-2">Sede</h2>
    <p class="text-neutral-600 leading-relaxed">Centro Culturale Blaise Pascal APS<br>Via Martiri di Cervarolo 74/3<br>42122 Reggio Emilia</p>
  </div>
  <div class="bg-neutral-50 rounded-2xl p-6 sm:p-8 border border-neutral-100">
    <div class="w-12 h-12 rounded-full bg-[#1a3a5c]/10 flex items-center justify-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/></svg>
    </div>
    <h2 class="font-bold text-[#1a3a5c] text-lg mb-2">Scrivici</h2>
    <p class="text-neutral-600 leading-relaxed"><a href="tel:+393534551422" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">353 4551422</a><br><a href="mailto:centroculturalepascal@gmail.com" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">centroculturalepascal@gmail.com</a><br><span class="text-sm text-neutral-500 mt-1 block">C.F. 91010820354</span></p>
  </div>
  <div class="bg-neutral-50 rounded-2xl p-6 sm:p-8 border border-neutral-100">
    <div class="w-12 h-12 rounded-full bg-[#1a3a5c]/10 flex items-center justify-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M17 8h2a2 2 0 012 2v6a2 2 0 01-2 2h-2v4l-4-4H9a1.994 1.994 0 01-1.414-.586m0 0L11 14h4a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2v4l.586-.586z"/></svg>
    </div>
    <h2 class="font-bold text-[#1a3a5c] text-lg mb-2">Seguici</h2>
    <div class="flex gap-3 mt-2">
      <a href="https://www.facebook.com/centroculturaleblaisepascal" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 bg-[#1877f2] text-white px-4 py-2 rounded-lg hover:opacity-90 text-sm font-medium"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>Facebook</a>
      <a href="https://www.youtube.com/@ccpascalre" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 bg-[#ff0000] text-white px-4 py-2 rounded-lg hover:opacity-90 text-sm font-medium"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>YouTube</a>
    </div>
  </div>
  <div class="bg-neutral-50 rounded-2xl p-6 sm:p-8 border border-neutral-100">
    <div class="w-12 h-12 rounded-full bg-[#1a3a5c]/10 flex items-center justify-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1"/></svg>
    </div>
    <h2 class="font-bold text-[#1a3a5c] text-lg mb-2">Link utili</h2>
    <ul class="space-y-2 text-sm">
      <li><a href="https://www.facebook.com/centroculturaleblaisepascal" target="_blank" rel="noopener noreferrer" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">Centro Culturale Blaise Pascal APS — Facebook</a></li>
      <li><a href="https://www.centriculturali.org" target="_blank" rel="noopener noreferrer" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">AIC — Associazione Italiana Centri Culturali</a></li>
      <li><a href="https://www.meetingrimini.org" target="_blank" rel="noopener noreferrer" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">Meeting per l'amicizia tra i popoli</a></li>
      <li><a href="https://it.clonline.org" target="_blank" rel="noopener noreferrer" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">Comunione e Liberazione</a></li>
      <li><a href="https://www.diocesi.re.it" target="_blank" rel="noopener noreferrer" class="text-[#4a90c4] hover:text-[#1a3a5c] font-medium">Diocesi Reggio Emilia</a></li>
    </ul>
  </div>
  <div class="bg-neutral-50 rounded-2xl p-6 sm:p-8 border border-neutral-100">
    <div class="w-12 h-12 rounded-full bg-[#1a3a5c]/10 flex items-center justify-center mb-4">
      <svg xmlns="http://www.w3.org/2000/svg" class="h-5 w-5 text-[#1a3a5c]" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>
    </div>
    <h2 class="font-bold text-[#1a3a5c] text-lg mb-2">Info</h2>
    <p class="text-neutral-600 leading-relaxed text-sm">Il Centro Culturale opera principalmente attraverso l'organizzazione di eventi serali, conferenze e incontri. Segui le nostre pagine social per restare aggiornato sulle prossime iniziative.</p>
  </div>
</div>`,
      },
    },
    { id: id(), type: "spacer", props: { height: "2rem" } },
    {
      id: id(), type: "map",
      props: {
        address: "Via Martiri di Cervarolo 74/3, 42122 Reggio Emilia",
        embedUrl: "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d2832.4!2d10.6279!3d44.6983!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x0!2sReggio+Emilia!5e0!3m2!1sit!2sit!4v1",
        height: 400,
      },
    },
  ];
}

/* ════════════════════════════════════════════════════════════════════════
 *  SOSTIENICI
 * ════════════════════════════════════════════════════════════════════════ */
function sostieniciBlocks(): Block[] {
  return [
    {
      id: id(), type: "hero",
      props: {
        title: "Dona il tuo 5×1000",
        subtitle: "Una scelta che non ti costa nulla — Codice Fiscale: 91010820354",
        bgColor: "#1a3a5c",
        textColor: "#ffffff",
        align: "center",
        ctaText: "Scopri come fare",
        ctaUrl: "#come-fare",
      },
    },
    {
      id: id(), type: "text",
      props: {
        html: `<p style="font-size:1.125rem">Destinare il <strong>5 per mille</strong> al Centro Culturale Blaise Pascal è semplice e gratuito: basta inserire il nostro codice fiscale nella dichiarazione dei redditi.</p>
<h3 id="come-fare">Come fare?</h3>
<ol>
<li>Nella tua dichiarazione dei redditi (730 o Modello Redditi), trova la sezione "Scelta per la destinazione del 5 per mille"</li>
<li>Apponi la tua <strong>firma</strong> nel riquadro dedicato al "Sostegno del volontariato e delle associazioni di promozione sociale"</li>
<li>Scrivi il codice fiscale <strong>91010820354</strong> nello spazio indicato</li>
</ol>`,
      },
    },
    { id: id(), type: "spacer", props: { height: "2rem" } },
    {
      id: id(), type: "text",
      props: {
        html: `<h2>Donazione diretta</h2>
<p>Se desideri sostenere le nostre attività con una donazione, puoi effettuare un bonifico bancario alle seguenti coordinate:</p>
<p><strong>Intestatario:</strong> Centro Culturale Blaise Pascal APS<br>
<strong>IBAN:</strong> <code>IT XX X XXXXX XXXXX XXXXXXXXXXXX</code><br>
<em>(Contattaci a <a href="mailto:centroculturalepascal@gmail.com">centroculturalepascal@gmail.com</a> per ricevere le coordinate bancarie complete)</em><br>
<strong>Causale:</strong> Donazione liberale Centro Culturale Blaise Pascal APS</p>`,
      },
    },
    { id: id(), type: "spacer", props: { height: "2rem" } },
    {
      id: id(), type: "cards",
      props: {
        cards: [
          { icon: "🎓", title: "Cultura", description: "Conferenze, incontri e dibattiti con personalità del mondo della cultura e della scienza.", bgColor: "#fef3c7" },
          { icon: "🤝", title: "Dialogo", description: "Uno spazio aperto dove fede e ragione si incontrano per un confronto leale e costruttivo.", bgColor: "#dbeafe" },
          { icon: "🏛️", title: "Comunità", description: "Dal 1986 al servizio di Reggio Emilia e di tutti coloro che cercano la verità.", bgColor: "#d1fae5" },
        ],
        columns: 3,
      },
    },
    { id: id(), type: "spacer", props: { height: "2rem" } },
    {
      id: id(), type: "cta",
      props: {
        title: "Hai domande o vuoi saperne di più?",
        buttonText: "Contattaci",
        buttonUrl: "/contatti",
        bgColor: "#1a3a5c",
        textColor: "#ffffff",
      },
    },
  ];
}

/* ════════════════════════════════════════════════════════════════════════
 *  PRIVACY POLICY
 * ════════════════════════════════════════════════════════════════════════ */
function privacyBlocks(): Block[] {
  return [
    {
      id: id(), type: "text",
      props: {
        html: `<h2>Titolare del trattamento</h2>
<p><strong>Centro Culturale Blaise Pascal APS</strong><br>Via Martiri di Cervarolo 74/3 — 42122 Reggio Emilia<br>C.F. 91010820354<br>Email: <a href="mailto:centroculturalepascal@gmail.com">centroculturalepascal@gmail.com</a></p>

<h2>Tipologie di dati raccolti</h2>
<p>Questo sito web non raccoglie dati personali degli utenti in forma diretta, salvo i dati di navigazione acquisiti automaticamente dai sistemi informatici preposti al funzionamento del sito (es. indirizzo IP, tipo di browser, sistema operativo, nome di dominio e indirizzi dei siti web da cui è stato effettuato l'accesso).</p>

<h2>Finalità del trattamento</h2>
<p>I dati di navigazione vengono utilizzati al solo fine di ricavare informazioni statistiche anonime sull'uso del sito e per controllarne il corretto funzionamento. I dati potrebbero essere utilizzati per l'accertamento di responsabilità in caso di ipotetici reati informatici ai danni del sito.</p>

<h2>Cookie</h2>
<p>Per informazioni dettagliate sull'utilizzo dei cookie, si rimanda alla nostra <a href="/cookie">Cookie Policy</a>.</p>

<h2>Diritti dell'interessato</h2>
<p>Ai sensi degli articoli 15-22 del Regolamento UE 2016/679 (GDPR), l'interessato ha il diritto di:</p>
<ul>
<li>ottenere la conferma dell'esistenza dei propri dati personali e la loro comunicazione in forma intelligibile;</li>
<li>ottenere l'indicazione dell'origine dei dati, delle finalità e delle modalità del trattamento;</li>
<li>ottenere l'aggiornamento, la rettificazione o l'integrazione dei dati;</li>
<li>ottenere la cancellazione, la trasformazione in forma anonima o il blocco dei dati trattati in violazione di legge;</li>
<li>opporsi al trattamento per motivi legittimi.</li>
</ul>
<p>Le richieste vanno inviate al Titolare del trattamento all'indirizzo email sopra indicato.</p>

<h2>Modifiche alla presente informativa</h2>
<p>Il Titolare si riserva il diritto di apportare modifiche alla presente informativa in qualunque momento, dandone pubblicità agli utenti su questa pagina.</p>

<p><em>Ultimo aggiornamento: gennaio 2025</em></p>`,
      },
    },
  ];
}

/* ════════════════════════════════════════════════════════════════════════
 *  COOKIE POLICY
 * ════════════════════════════════════════════════════════════════════════ */
function cookieBlocks(): Block[] {
  return [
    {
      id: id(), type: "text",
      props: {
        html: `<h2>Cosa sono i cookie</h2>
<p>I cookie sono piccoli file di testo che i siti visitati inviano al browser dell'utente, dove vengono memorizzati, per poi essere ritrasmessi agli stessi siti alla visita successiva.</p>

<h2>Cookie utilizzati da questo sito</h2>

<h3>Cookie tecnici</h3>
<p>Questo sito utilizza cookie tecnici strettamente necessari al corretto funzionamento del sito. Questi cookie non raccolgono informazioni personali e non necessitano di consenso preventivo.</p>

<h3>Cookie di terze parti</h3>
<p>Questo sito potrebbe incorporare contenuti da servizi terzi (YouTube, Google Maps, Facebook) che possono installare cookie propri. Il Centro Culturale Blaise Pascal non ha controllo sui cookie installati da terze parti. Per maggiori informazioni, consulta le rispettive privacy policy:</p>
<ul>
<li><a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">Google / YouTube</a></li>
<li><a href="https://www.facebook.com/privacy/explanation" target="_blank" rel="noopener noreferrer">Facebook</a></li>
</ul>

<h2>Come gestire i cookie</h2>
<p>L'utente può gestire le preferenze relative ai cookie direttamente dal proprio browser. Ecco le guide per i principali browser:</p>
<ul>
<li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer">Google Chrome</a></li>
<li><a href="https://support.mozilla.org/it/kb/Gestione%20dei%20cookie" target="_blank" rel="noopener noreferrer">Mozilla Firefox</a></li>
<li><a href="https://support.apple.com/it-it/guide/safari/sfri11471/mac" target="_blank" rel="noopener noreferrer">Apple Safari</a></li>
<li><a href="https://support.microsoft.com/it-it/windows/gestire-i-cookie-in-microsoft-edge" target="_blank" rel="noopener noreferrer">Microsoft Edge</a></li>
</ul>

<h2>Riferimenti normativi</h2>
<p>Per ulteriori informazioni sulla tutela dei dati personali, si consulti la nostra <a href="/privacy">Privacy Policy</a>.</p>
<p>Riferimenti: Regolamento UE 2016/679 (GDPR), D.lgs. 196/2003 (Codice Privacy), Provvedimento del Garante per la protezione dei dati personali n. 229 dell'8 maggio 2014.</p>

<p><em>Ultimo aggiornamento: gennaio 2025</em></p>`,
      },
    },
  ];
}

/* ════════════════════════════════════════════════════════════════════════
 *  EXPORT
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Ritorna i blocchi predefiniti per una pagina dato il suo slug.
 * Contengono esattamente il contenuto attuale delle pagine statiche,
 * pronti per essere modificati nel Page Builder.
 */
export function getDefaultBlocks(slug: string): Block[] {
  // I blocchi qui sotto sono i contenuti del sito storico. Un'immagine costruita
  // per un altro sito (NEXT_PUBLIC_SITE_ID) non deve proporli, nemmeno nell'editor.
  const sito = process.env.NEXT_PUBLIC_SITE_ID;
  if (sito && sito !== "default") return [];
  switch (slug) {
    case "homepage":     return homepageBlocks();
    case "chi-siamo":    return chiSiamoBlocks();
    case "contatti":     return contattiBlocks();
    case "sostienici":   return sostieniciBlocks();
    case "privacy":      return privacyBlocks();
    case "cookie-policy": return cookieBlocks();
    default:             return [];
  }
}

