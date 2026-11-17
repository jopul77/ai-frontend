import { api, type RelatoreWithCountDto } from "@/lib/api";

/**
 * Widget "Abbiamo Incontrato" — tag cloud dei relatori.
 *
 * Replica fedele del RelatoriWidget WordPress originale:
 * - font-size: 10 + (count * 2) px
 * - colori random scuri (#000000 – #888888), generati deterministicamente dallo slug
 * - conteggio tra parentesi (N) con font-size:0.8em e opacity:0.6
 * - ordinamento per cognome (ultima parola del nome)
 * - line-height: 2.5, display: inline-block, margin: 0 5px 10px 5px
 */
export async function AbbiamoIncontrato() {
  let relatori: RelatoreWithCountDto[] = [];

  try {
    relatori = await api.relatori.withEventCount();
  } catch {
    return null;
  }

  if (relatori.length === 0) return null;

  // Ordinamento per cognome (ultima parola del nome), come nel widget WP
  const sorted = [...relatori].sort((a, b) => {
    const aLast = a.nome.trim().split(/\s+/).pop() || "";
    const bLast = b.nome.trim().split(/\s+/).pop() || "";
    return aLast.localeCompare(bLast, "it");
  });

  // Genera colore deterministico scuro dallo slug (range #000000 – #888888)
  function hashColor(slug: string): string {
    let hash = 0;
    for (let i = 0; i < slug.length; i++) {
      hash = slug.charCodeAt(i) + ((hash << 5) - hash);
    }
    const r = Math.abs(hash >> 16) % 0x89;
    const g = Math.abs(hash >> 8) % 0x89;
    const b = Math.abs(hash) % 0x89;
    return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
  }

  return (
    <div style={{ lineHeight: 2.5 }}>
      {sorted.map((r) => (
          <a
            key={r.id}
            href={`/eventi/relatore/${r.slug}`}
            style={{
              fontSize: `${10 + r.eventCount * 2}px`,
              color: hashColor(r.slug),
              display: "inline-block",
              margin: "0 5px 10px 5px",
              textDecoration: "none",
            }}
          >
            {r.nome}{" "}
            <span style={{ fontSize: "0.8em", opacity: 0.6 }}>
              ({r.eventCount})
            </span>
          </a>
        ))}
    </div>
  );
}
