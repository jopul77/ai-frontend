"use client";

import type { ReactNode } from "react";

/**
 * Tabella responsive con due rendering paralleli — desktop "table" e mobile
 * "card stack" — pilotati dalla stessa definizione di colonne. Lo scopo e'
 * eliminare i duplicati che avevamo in admin (overflow-x-auto + tabelle che
 * sforavano dallo schermo su mobile) e dare alle nostre pagine admin un
 * comportamento prevedibile a tutte le breakpoint.
 *
 * Su >= sm: tabella tradizionale.
 *   - Le colonne possono dichiarare `priority`:
 *     "always" => sempre visibile
 *     "sm"     => "hidden sm:table-cell" (visibile da sm in su)
 *     "md"     => "hidden md:table-cell" (visibile da md in su)
 *     "lg"     => "hidden lg:table-cell" (visibile solo da lg in su)
 *
 * Su < sm: ogni riga e' una card verticale. Le colonne vengono impilate
 * in `label: value`, salvo che la colonna abbia `hideOnMobileCard`.
 *
 * Per editing inline: il chiamante puo' passare `renderRow` per sostituire
 * completamente la card su mobile (tipico per la modalita' edit con input
 * fields), e per la table puo' fornire celle che includono <input> nei
 * suoi `columns[].render`.
 */
export type ColumnPriority = "always" | "sm" | "md" | "lg";

export interface ColumnDef<T> {
  /** identifier univoco della colonna */
  key: string;
  /** header visibile nella table desktop */
  header: ReactNode;
  /** label mostrata nella card mobile (default: identica a header) */
  mobileLabel?: ReactNode;
  /** funzione che renderizza la cella per la riga data */
  render: (row: T) => ReactNode;
  /** "always" => sempre visibile; "sm" => hidden sm:table-cell; "md" => hidden md:table-cell;
   *  "lg" => hidden lg:table-cell (per colonne dettagliate tipo "Argomenti override").
   *  In modalita' card su <sm e' sempre visibile.
   *  In modalita' card su mobile puoi nasconderla esplicitamente con `hideOnMobileCard`. */
  priority?: ColumnPriority;
  /** Se true, in modalita' card mobile NON viene renderizzata. Default: false */
  hideOnMobileCard?: boolean;
  /** Se true, in modalita' card mobile, la label non viene mostrata (utile per il titolo). */
  hideMobileLabel?: boolean;
  /** className aggiuntiva per la cella (table) */
  cellClassName?: string;
  /** className aggiuntiva per l'header (table) */
  headerClassName?: string;
}

export interface ResponsiveTableProps<T> {
  columns: ColumnDef<T>[];
  rows: T[];
  keyFn: (row: T) => string | number;
  /** Render azioni a destra della riga (Modifica, Elimina, ecc) */
  actions?: (row: T) => ReactNode;
  /** Larghezza colonna actions su table desktop, default: w-32 */
  actionsWidthClass?: string;
  loading?: boolean;
  loadingText?: string;
  emptyText?: string;
  /** Override completo del rendering della card mobile per casi edge (es. inline edit) */
  renderMobileCard?: (row: T) => ReactNode;
}

const PRIORITY_TABLE_CLASS: Record<ColumnPriority, string> = {
  always: "",
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
};

export function ResponsiveTable<T>({
  columns,
  rows,
  keyFn,
  actions,
  actionsWidthClass = "w-32",
  loading = false,
  loadingText = "Caricamento…",
  emptyText = "Nessun elemento",
  renderMobileCard,
}: ResponsiveTableProps<T>) {
  const colCount = columns.length + (actions ? 1 : 0);

  return (
    <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
      {/* ── Desktop / tablet table (>= sm) ─────────────────────────── */}
      <table className="hidden sm:table w-full text-sm">
        <thead>
          <tr className="bg-neutral-50 border-b border-neutral-200">
            {columns.map((c) => (
              <th
                key={c.key}
                className={`text-left px-4 py-3 font-semibold text-neutral-600 ${
                  PRIORITY_TABLE_CLASS[c.priority ?? "always"]
                } ${c.headerClassName ?? ""}`}
              >
                {c.header}
              </th>
            ))}
            {actions && <th className={`px-4 py-3 ${actionsWidthClass}`} />}
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={colCount} className="px-4 py-8 text-center text-neutral-400">
                {loadingText}
              </td>
            </tr>
          )}
          {!loading &&
            rows.map((row) => (
              <tr key={keyFn(row)} className="border-b border-neutral-100 hover:bg-neutral-50 transition-colors">
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`px-4 py-3 ${PRIORITY_TABLE_CLASS[c.priority ?? "always"]} ${c.cellClassName ?? ""}`}
                  >
                    {c.render(row)}
                  </td>
                ))}
                {actions && <td className="px-4 py-3 text-right space-x-3">{actions(row)}</td>}
              </tr>
            ))}
          {!loading && rows.length === 0 && (
            <tr>
              <td colSpan={colCount} className="px-4 py-8 text-center text-neutral-400">
                {emptyText}
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* ── Mobile card stack (< sm) ───────────────────────────────── */}
      <ul className="sm:hidden divide-y divide-neutral-100">
        {loading && (
          <li className="px-4 py-8 text-center text-neutral-400 text-sm">{loadingText}</li>
        )}
        {!loading && rows.length === 0 && (
          <li className="px-4 py-8 text-center text-neutral-400 text-sm">{emptyText}</li>
        )}
        {!loading &&
          rows.map((row) => (
            <li key={keyFn(row)} className="px-4 py-3">
              {renderMobileCard ? (
                renderMobileCard(row)
              ) : (
                <MobileCard columns={columns} row={row} actions={actions} />
              )}
            </li>
          ))}
      </ul>
    </div>
  );
}

/**
 * Card di default per una riga su mobile. Le colonne vengono impilate
 * verticalmente con label + valore. La prima colonna (di solito il titolo)
 * di solito ha `hideMobileLabel: true` per evitare la label "Titolo".
 */
function MobileCard<T>({
  columns,
  row,
  actions,
}: {
  columns: ColumnDef<T>[];
  row: T;
  actions?: (row: T) => ReactNode;
}) {
  const visibleCols = columns.filter((c) => !c.hideOnMobileCard);
  return (
    <div className="space-y-1.5">
      {visibleCols.map((c, idx) => {
        const value = c.render(row);
        const label = c.mobileLabel ?? c.header;
        // Prima colonna senza label (titolo): rendi piu' grande e prominente
        if (idx === 0 && c.hideMobileLabel) {
          return (
            <div key={c.key} className="font-medium text-neutral-800 text-sm">
              {value}
            </div>
          );
        }
        return (
          <div key={c.key} className="flex items-baseline gap-2 text-xs">
            <span className="text-neutral-400 font-medium uppercase tracking-wider min-w-[64px] shrink-0">
              {label}
            </span>
            <span className="text-neutral-700 break-words">{value}</span>
          </div>
        );
      })}
      {actions && (
        <div className="pt-2 mt-2 border-t border-neutral-100 flex items-center gap-3 flex-wrap">
          {actions(row)}
        </div>
      )}
    </div>
  );
}
