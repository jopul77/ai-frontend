import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{ts,tsx}",
    // BUG-FIX category-colors: globals.css contiene le @apply per le pill
    // .approfondimento-bg-* / .approfondimento-backdrop-* — Tailwind v3
    // JIT estrae le classi solo dai file dichiarati qui, altrimenti i
    // bg-{color}-100/50 referenziati nel CSS vengono purgati anche se
    // presenti nel source.
    "./src/app/**/*.css",
  ],
  theme: {
    extend: {
      fontFamily: {
        // Perf-FIX: Inter ora arriva via next/font/google (self-hosted) e
        // viene esposto come CSS variable --font-inter. Tailwind lo legge
        // qui in modo da continuare a usare {@code className="font-sans"}
        // o l'attributo {@code antialiased font-sans} sul body.
        // Fallback chain inalterata se la variable non si carica.
        sans: ["var(--font-inter)", "Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
    },
  },
  // BUG-FIX category-colors:
  //   I colori delle categorie (vedi src/lib/category-colors.ts) sono
  //   costruiti via mappa statica e usati con `.split(" ")[0]` o tramite
  //   composizione di stringa (es. `bg-${color}-100`). Tailwind v3 JIT non
  //   riesce sempre a inferire la classe finale dal source: il pill
  //   "uno-sguardo-sul-mondo" passa da bg-sky-100 a bg-indigo-100, ma se
  //   bg-indigo-* non era mai stato visto direttamente in un file .tsx
  //   prima, Tailwind lo purga dal CSS compilato → il browser non vede mai
  //   il nuovo colore (rimane bianco/transparent o fallback default).
  //   La safelist forza la generazione di tutte le sfumature usate dalle
  //   categorie, indipendentemente da quali combo siano effettivamente
  //   referenziate al momento del build.
  safelist: [
    {
      pattern:
        /^(bg|text|from|to|border)-(orange|amber|pink|violet|emerald|indigo|rose|cyan|sky)-(50|100|200|300|400|500|600|700|800|900)$/,
    },
  ],
  plugins: [],
};

export default config;
