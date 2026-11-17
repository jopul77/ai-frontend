/**
 * Quadrato blu con data — replica del badge usato nel sito WP originale.
 * Mostra mese abbreviato, giorno e anno in un box colorato.
 */
export function DateBadge({ dateStr }: { dateStr: string }) {
  const d = new Date(dateStr);
  const month = d.toLocaleDateString("it-IT", { month: "short" }).toUpperCase();
  const day = d.getDate();
  const year = d.getFullYear();

  return (
    <div className="shrink-0 flex flex-col items-center justify-center bg-[#4a90c4] text-white rounded w-16 h-16 sm:w-20 sm:h-20 text-center leading-tight">
      <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wide">
        {month}
      </span>
      <span className="text-xl sm:text-2xl font-bold leading-none">{day}</span>
      <span className="text-[10px] sm:text-xs">{year}</span>
    </div>
  );
}
