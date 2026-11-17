"use client";

import type { ReactNode } from "react";

/**
 * RowActionsToolbar
 * ─────────────────
 * Toolbar compatta per le azioni di riga nelle pagine di riepilogo
 * (approfondimenti, eventi). Raggruppa visivamente le azioni con
 * separatori verticali in tre cluster:
 *
 *   [ STATO ]  │  [ MODIFICA · ELIMINA ]  │  [ SOCIAL ]
 *
 * Obiettivo: ridurre il rumore visivo dei 5+ bottoni colorati che
 * prima venivano allineati uno dopo l'altro senza alcuna gerarchia.
 *
 * I gruppi vuoti vengono saltati (niente separatori "appesi").
 */
export interface RowActionsToolbarProps {
  /** Cluster sinistro: azioni di cambio stato (Pubblica, Approva, Rifiuta…) */
  status?: ReactNode;
  /** Cluster centrale: Modifica + Elimina (icone). */
  manage?: ReactNode;
  /** Cluster destro: bottoni social (FB/IG). */
  social?: ReactNode;
  className?: string;
}

export function RowActionsToolbar({
  status,
  manage,
  social,
  className = "",
}: RowActionsToolbarProps) {
  const groups = [status, manage, social].filter(Boolean) as ReactNode[];
  if (groups.length === 0) return null;

  return (
    <div
      className={`inline-flex items-center gap-1.5 sm:gap-2 flex-wrap justify-end ${className}`}
    >
      {groups.map((g, i) => (
        <div key={i} className="contents">
          {i > 0 && (
            <span
              aria-hidden
              className="hidden sm:inline-block w-px h-5 bg-neutral-200"
            />
          )}
          <div className="inline-flex items-center gap-1 sm:gap-1.5">{g}</div>
        </div>
      ))}
    </div>
  );
}

/**
 * Bottone iconato neutro per le azioni "manage" (Modifica/Elimina). Mantiene
 * un tap target di ~36px su mobile e mostra un tooltip nativo.
 */
export function IconActionButton({
  title,
  onClick,
  href,
  variant = "default",
  children,
  disabled,
}: {
  title: string;
  onClick?: () => void;
  href?: string;
  variant?: "default" | "danger";
  children: ReactNode;
  disabled?: boolean;
}) {
  const colors =
    variant === "danger"
      ? "text-red-500 hover:text-red-700 hover:bg-red-50"
      : "text-neutral-500 hover:text-[#1a3a5c] hover:bg-neutral-100";
  const cls = `inline-flex items-center justify-center w-9 h-9 rounded-md transition-colors disabled:opacity-40 ${colors}`;
  if (href) {
    // Link nativo (Next.js Link va passato già come children se serve prefetch).
    return (
      <a href={href} title={title} aria-label={title} className={cls}>
        {children}
      </a>
    );
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-label={title}
      className={cls}
    >
      {children}
    </button>
  );
}

/* ── Icone inline ──────────────────────────────────────────────── */

export const PencilIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden
  >
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
  </svg>
);

export const TrashIcon = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className="w-4 h-4"
    aria-hidden
  >
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6M14 11v6" />
    <path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </svg>
);

