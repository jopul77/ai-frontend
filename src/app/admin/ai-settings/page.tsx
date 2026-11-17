import Link from "next/link";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Configurazione AI — Admin" };

interface HubCard {
  label: string;
  href: string;
  description: string;
  color: string;
  icon: ReactNode;
}

// Configurazione: dove si modifica il comportamento dell'AI.
const CONFIG: HubCard[] = [
  {
    label: "Provider AI",
    href: "/admin/ai-providers",
    description: "Aggiungi, modifica o disabilita i provider e le relative API key (cifrate a riposo).",
    color: "bg-indigo-500",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 7h10v10H7V7z" />
      </svg>
    ),
  },
  {
    label: "Catena provider",
    href: "/admin/ai-chain",
    description: "Ordine di fallback dei provider per ciascun contesto (testo, OCR, analisi, citazioni…).",
    color: "bg-sky-500",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M13.828 10.172a4 4 0 010 5.656l-3 3a4 4 0 01-5.656-5.656l1.5-1.5m9.656-1.344a4 4 0 000-5.656l-.001-.001a4 4 0 00-5.656 0l-1.5 1.5" />
      </svg>
    ),
  },
  {
    label: "Impostazioni",
    href: "/admin/settings",
    description: "Soglie e parametri operativi: notifiche, gruppi WhatsApp, circuit breaker, threshold.",
    color: "bg-emerald-500",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
];

// Monitoraggio: dove si osserva il comportamento dell'AI (sola lettura/revisione).
const MONITORING: HubCard[] = [
  {
    label: "AI stats",
    href: "/admin/ai-stats",
    description: "Tasso di citazione e performance per provider.",
    color: "bg-violet-500",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    label: "AI Feedback",
    href: "/admin/ai-feedback",
    description: "Valutazioni e qualità delle risposte generate.",
    color: "bg-amber-500",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
  },
  {
    label: "Correzioni AI",
    href: "/admin/ai-corrections",
    description: "Correzioni manuali applicate agli output dell'AI.",
    color: "bg-rose-500",
    icon: (
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2v-4M15 3h6v6M10 14L21 3" />
      </svg>
    ),
  },
];

function CardGrid({ cards }: { cards: HubCard[] }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {cards.map((c) => (
        <Link
          key={c.href}
          href={c.href}
          className="group flex items-start gap-4 bg-white rounded-xl border border-neutral-200 p-5 hover:shadow-md transition-shadow"
        >
          <div className={`w-10 h-10 ${c.color} rounded-lg flex items-center justify-center text-white shrink-0`}>
            {c.icon}
          </div>
          <div className="min-w-0">
            <h3 className="font-semibold text-neutral-800 text-sm flex items-center gap-1">
              {c.label}
              <span className="text-neutral-300 group-hover:text-[#4a90c4] transition-colors">→</span>
            </h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{c.description}</p>
          </div>
        </Link>
      ))}
    </div>
  );
}

export default function AiSettingsHub() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-[#1a3a5c] mb-1">Configurazione AI</h1>
      <p className="text-sm text-neutral-500 mb-8">
        Tutto ciò che riguarda l'intelligenza artificiale: provider, ordine di fallback, soglie e monitoraggio.
      </p>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400 mb-3">Configurazione</h2>
      <div className="mb-10">
        <CardGrid cards={CONFIG} />
      </div>

      <h2 className="text-sm font-semibold uppercase tracking-wide text-neutral-400 mb-3">Monitoraggio</h2>
      <CardGrid cards={MONITORING} />
    </div>
  );
}
