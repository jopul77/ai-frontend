"use client";

import { useState } from "react";
import { api, type SocialNetwork, type SocialPublishResult } from "@/lib/api";

/**
 * Bottoni "Pubblica su Facebook" / "Pubblica su Instagram" da mostrare nelle
 * pagine admin di approfondimenti ed eventi (lista + dettaglio).
 *
 * Stati gestiti:
 *  - status !== "PUBLISHED"     → entrambi disabilitati (tooltip esplicativo)
 *  - facebookPostId/instagramMediaId presenti → label "Ri-pubblica" + data
 *  - durante la chiamata        → spinner + bottone disabilitato (5–15s)
 *
 * Errori (status code dal backend):
 *  - 409: già pubblicato di recente   → alert
 *  - 422: skip volontario (no media)  → alert con skipReason
 *  - 502: Meta ha rifiutato           → alert
 *  - 404: contenuto non trovato       → alert
 *  - 400: status !== PUBLISHED        → alert
 */
export interface SocialPublishButtonsProps {
  /** Tipo di entità: determina endpoint + identificatore. */
  entityType: "approfondimenti" | "eventi";
  /** Per approfondimenti: ID numerico. Per eventi: slug. */
  idOrSlug: number | string;
  /** Status corrente (DRAFT/PUBLISHED/...) — se != PUBLISHED bottoni disabilitati. */
  status: string | null | undefined;
  facebookPostId?: string | null;
  facebookPublishedAt?: string | null;
  instagramMediaId?: string | null;
  instagramPublishedAt?: string | null;
  /** Callback invocata dopo una pubblicazione riuscita (per ricaricare la riga). */
  onPublished?: (network: SocialNetwork, result: SocialPublishResult) => void;
  /** Layout: "row" inline, "stack" verticale. Default "row". */
  layout?: "row" | "stack";
  /** Variante "compact" usa solo icona+spinner (per liste densi). */
  compact?: boolean;
}

export function SocialPublishButtons({
  entityType,
  idOrSlug,
  status,
  facebookPostId,
  facebookPublishedAt,
  instagramMediaId,
  instagramPublishedAt,
  onPublished,
  layout = "row",
  compact = false,
}: SocialPublishButtonsProps) {
  const [loadingNet, setLoadingNet] = useState<SocialNetwork | null>(null);

  const isPublished = status === "PUBLISHED";
  const disabledReason = !isPublished
    ? "Pubblica prima il contenuto sul sito"
    : null;

  async function publish(network: SocialNetwork) {
    if (!isPublished) return;
    const alreadyPublished =
      network === "facebook" ? !!facebookPostId : !!instagramMediaId;
    if (alreadyPublished) {
      const ok = confirm(
        `Genererà un nuovo post duplicato su ${network === "facebook" ? "Facebook" : "Instagram"}. Continuare?`,
      );
      if (!ok) return;
    }
    setLoadingNet(network);
    try {
      const result =
        entityType === "approfondimenti"
          ? await api.approfondimenti.publishSocial(Number(idOrSlug), network)
          : await api.eventi.publishSocial(String(idOrSlug), network);

      if (result.ok) {
        alert(
          `✓ Pubblicato su ${network === "facebook" ? "Facebook" : "Instagram"}` +
            (result.postId ? `\nID post: ${result.postId}` : ""),
        );
        onPublished?.(network, result);
      } else if (result.httpStatus === 409) {
        alert(`Già pubblicato di recente: ${result.error ?? ""}`);
      } else if (result.httpStatus === 422) {
        alert(`Skip pubblicazione: ${result.skipReason ?? result.error ?? "non disponibile"}`);
      } else if (result.httpStatus === 502) {
        alert(`Meta ha rifiutato la richiesta: ${result.error ?? "errore sconosciuto"}`);
      } else if (result.httpStatus === 404) {
        alert("Contenuto non trovato lato backend");
      } else if (result.httpStatus === 400) {
        alert(result.error ?? "Pubblica prima il contenuto sul sito");
      } else if (result.httpStatus === 401) {
        // Già gestito dal redirect in api.ts
      } else {
        alert(`Errore (${result.httpStatus}): ${result.error ?? "non disponibile"}`);
      }
    } finally {
      setLoadingNet(null);
    }
  }

  const fmtDate = (iso: string | null | undefined) => {
    if (!iso) return null;
    try {
      return new Date(iso).toLocaleString("it-IT", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  };

  const fbDate = fmtDate(facebookPublishedAt);
  const igDate = fmtDate(instagramPublishedAt);
  const fbAlready = !!facebookPostId;
  const igAlready = !!instagramMediaId;

  // Icone SVG inline (evitiamo dipendenze esterne)
  const FacebookIcon = (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor" aria-hidden>
      <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.5 1.49-3.88 3.77-3.88 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.77-1.63 1.56v1.87h2.78l-.44 2.91h-2.34V22c4.78-.76 8.44-4.92 8.44-9.94z" />
    </svg>
  );
  const InstagramIcon = (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="currentColor" aria-hidden>
      <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23a3.7 3.7 0 0 1-.9 1.38 3.7 3.7 0 0 1-1.38.9c-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.7 3.7 0 0 1-1.38-.9 3.7 3.7 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23-.06-1.27-.07-1.65-.07-4.85s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41 1.27-.06 1.65-.07 4.85-.07M12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.34 4.14.63 3.35.93 2.68 1.34 2.01 2.01 1.34 2.68.93 3.35.63 4.14.34 4.9.13 5.78.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.27 2.15.56 2.91.3.79.71 1.46 1.38 2.13.67.67 1.34 1.08 2.13 1.38.76.29 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.27 2.91-.56.79-.3 1.46-.71 2.13-1.38.67-.67 1.08-1.34 1.38-2.13.29-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.27-2.15-.56-2.91a5.7 5.7 0 0 0-1.38-2.13A5.7 5.7 0 0 0 19.86.63c-.76-.29-1.64-.5-2.91-.56C15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 1 0 0 12.32A6.16 6.16 0 0 0 12 5.84zm0 10.16A4 4 0 1 1 12 8a4 4 0 0 1 0 8zm6.4-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88z" />
    </svg>
  );

  const baseBtn =
    "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed";
  const fbColor = "bg-[#1877F2] hover:bg-[#166FE5] text-white";
  const igColor =
    "text-white bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] hover:opacity-90";

  const containerClass =
    layout === "stack"
      ? "flex flex-col gap-1.5"
      : "flex items-center gap-1.5 flex-wrap";

  return (
    <div className={containerClass}>
      <button
        type="button"
        onClick={() => publish("facebook")}
        disabled={!isPublished || loadingNet !== null}
        title={disabledReason ?? (fbAlready ? `Pubblicato il ${fbDate}` : "Pubblica su Facebook")}
        className={`${baseBtn} ${fbColor}`}
      >
        {loadingNet === "facebook" ? <Spinner /> : FacebookIcon}
        {!compact && (
          <span>
            {fbAlready ? "Ri-pubblica" : "Pubblica"}
            <span className="hidden sm:inline"> su Facebook</span>
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={() => publish("instagram")}
        disabled={!isPublished || loadingNet !== null}
        title={disabledReason ?? (igAlready ? `Pubblicato il ${igDate}` : "Pubblica su Instagram")}
        className={`${baseBtn} ${igColor}`}
      >
        {loadingNet === "instagram" ? <Spinner /> : InstagramIcon}
        {!compact && (
          <span>
            {igAlready ? "Ri-pubblica" : "Pubblica"}
            <span className="hidden sm:inline"> su Instagram</span>
          </span>
        )}
      </button>
      {!compact && (fbAlready || igAlready || fbDate || igDate) && (
        <div className="basis-full text-[10px] text-neutral-500 leading-tight mt-0.5 flex flex-wrap gap-x-3">
          <span>
            📘 {fbAlready ? `✓ ${fbDate ?? ""}` : "— mai pubblicato"}
          </span>
          <span>
            📷 {igAlready ? `✓ ${igDate ?? ""}` : "— mai pubblicato"}
          </span>
        </div>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg
      className="w-3.5 h-3.5 animate-spin"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden
    >
      <circle
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
        opacity="0.25"
      />
      <path
        d="M22 12a10 10 0 0 0-10-10"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

