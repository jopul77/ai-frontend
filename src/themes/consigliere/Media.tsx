import type { EventoDto, EventoMediaItemDto } from "@/lib/api";
import { resolveExternalUrl, resolveImageUrl, resolveMediaUrl } from "@/lib/media-url";
import { toYouTubeEmbed } from "@/lib/youtube";

/** Nome della testata ricavato dall'indirizzo ("www.gazzettadireggio.it" → "gazzettadireggio.it"). */
function testataDi(indirizzo: string): string {
  try {
    return new URL(indirizzo).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function inOrdine(items: EventoMediaItemDto[] | null | undefined): EventoMediaItemDto[] {
  return [...(items ?? [])].sort((a, b) => a.position - b.position);
}

/**
 * Foto, video, articoli e documenti allegati a un'attività dall'area admin.
 * Ogni parte compare solo se c'è qualcosa da mostrare.
 */
export function MediaAttivita({ attivita }: Readonly<{ attivita: EventoDto }>) {
  const allegati = inOrdine(attivita.mediaItems);

  // Foto: quella principale, poi la galleria, senza ripetizioni.
  const foto: Array<{ url: string; didascalia: string }> = [];
  const aggiungi = (url: string | null, didascalia?: string | null) => {
    if (url && !foto.some((f) => f.url === url)) foto.push({ url, didascalia: didascalia ?? "" });
  };
  aggiungi(resolveImageUrl(attivita.foto));
  for (const a of allegati) {
    if (a.mediaType === "PHOTO" || a.mediaType === "GALLERY") aggiungi(resolveImageUrl(a.media), a.caption || a.title);
  }
  for (const g of attivita.gallery ?? []) aggiungi(resolveImageUrl(g));

  const video: Array<{ chiave: string; incorporato: string | null; file: string | null; link: string | null; titolo: string }> = [];
  if (attivita.videoUrl && !attivita.videoUrl.includes("digital4democracy")) {
    video.push({ chiave: "principale", incorporato: toYouTubeEmbed(attivita.videoUrl), file: null, link: attivita.videoUrl, titolo: "Video" });
  }
  for (const a of allegati) {
    if (a.mediaType === "VIDEO_URL") {
      const link = resolveExternalUrl(a.externalUrl);
      if (link) video.push({ chiave: `v${a.id}`, incorporato: toYouTubeEmbed(link), file: null, link, titolo: a.title || "Video" });
    } else if (a.mediaType === "VIDEO_FILE") {
      const file = resolveMediaUrl(a.media);
      if (file) video.push({ chiave: `v${a.id}`, incorporato: null, file, link: null, titolo: a.title || "Video" });
    }
  }

  const articoli = allegati
    .filter((a) => a.mediaType === "PRESS_URL" || a.mediaType === "PRESS_FILE")
    .map((a) => {
      const url = a.mediaType === "PRESS_URL" ? resolveExternalUrl(a.externalUrl) : resolveMediaUrl(a.media);
      return url ? { id: a.id, url, titolo: a.title || a.caption || "Leggi l'articolo", testata: a.mediaType === "PRESS_URL" ? testataDi(url) : "Ritaglio" } : null;
    })
    .filter((a): a is { id: number; url: string; titolo: string; testata: string } => a !== null);

  const documenti = allegati
    .filter((a) => a.mediaType === "PDF" || a.mediaType === "SLIDE" || a.mediaType === "NOTE")
    .map((a) => {
      const url = resolveMediaUrl(a.media);
      return url ? { id: a.id, url, titolo: a.title || a.media?.filename || "Documento" } : null;
    })
    .filter((d): d is { id: number; url: string; titolo: string } => d !== null);

  if (foto.length === 0 && video.length === 0 && articoli.length === 0 && documenti.length === 0) return null;

  return (
    <div className="media">
      {foto.length > 0 && (
        <div className={foto.length === 1 ? "galleria una" : "galleria"}>
          {foto.map((f) => (
            <figure key={f.url}>
              <a href={f.url} target="_blank" rel="noopener noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt={f.didascalia} loading="lazy" />
              </a>
              {f.didascalia && <figcaption>{f.didascalia}</figcaption>}
            </figure>
          ))}
        </div>
      )}

      {video.map((v) => (
        <div key={v.chiave} className="video">
          {v.incorporato ? (
            <iframe src={v.incorporato} title={v.titolo} loading="lazy" allowFullScreen
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture" />
          ) : v.file ? (
            <video src={v.file} controls preload="metadata" />
          ) : (
            <a className="link" href={v.link ?? "#"} target="_blank" rel="noopener noreferrer">Guarda il video: {v.titolo}</a>
          )}
        </div>
      ))}

      {articoli.length > 0 && (
        <>
          <h2>Ne ha parlato la stampa</h2>
          <ul className="stampa">
            {articoli.map((a) => (
              <li key={a.id}>
                <a href={a.url} target="_blank" rel="noopener noreferrer">{a.titolo}</a>
                {a.testata && <span>{a.testata}</span>}
              </li>
            ))}
          </ul>
        </>
      )}

      {documenti.length > 0 && (
        <p className="files">
          {documenti.map((d) => (
            <a key={d.id} className="link" href={d.url} target="_blank" rel="noopener noreferrer">{d.titolo}</a>
          ))}
        </p>
      )}
    </div>
  );
}

/**
 * Relatori di un'attività (convegno, incontro pubblico): foto, nome e una riga di presentazione.
 * Nulla se non ce ne sono.
 */
export function RelatoriAttivita({ attivita }: Readonly<{ attivita: EventoDto }>) {
  const relatori = attivita.relatori ?? [];
  if (relatori.length === 0) return null;
  return (
    <>
      <h2>{relatori.length === 1 ? "Relatore" : "Relatori"}</h2>
      <ul className="relatori">
        {relatori.map((r) => {
          const foto = resolveImageUrl(r.avatar);
          const bio = (r.bio ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
          return (
            <li key={r.id}>
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="" loading="lazy" decoding="async" />
              ) : (
                <span className="sigla" aria-hidden="true">{r.nome.trim().charAt(0).toUpperCase()}</span>
              )}
              <div>
                <strong>{r.nome}</strong>
                {bio && <p>{bio.length > 240 ? `${bio.slice(0, bio.lastIndexOf(" ", 240))}…` : bio}</p>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
