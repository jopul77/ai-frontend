"use client";

import { signOut, useSession } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { SitoAdminProvider } from "./SitoAdmin";
import { testo } from "@/themes/consigliere/fonts";
import "./admin-sito.css";

interface NavItem {
  label: string;
  href: string;
  icon: ReactNode;
  roles?: string[]; // Ruoli autorizzati a vedere questa voce
}

const NAV: NavItem[] = [
  {
    label: "Dashboard",
    href: "/admin",
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
    ),
  },
  {
    label: "Eventi",
    href: "/admin/eventi",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
    ),
  },
  {
    label: "Eventi segnalati",
    href: "/admin/eventi-esterni",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
        </svg>
    ),
  },
  {
    label: "Approfondimenti",
    href: "/admin/approfondimenti",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
    ),
  },
  {
    label: "Post",
    href: "/admin/posts",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
    ),
  },
  {
    label: "Pagine",
    href: "/admin/pagine",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
    ),
  },
  {
    label: "Home Blocks",
    href: "/admin/home-blocks",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 6a2 2 0 012-2h3a2 2 0 012 2v3a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM13 6a2 2 0 012-2h3a2 2 0 012 2v3a2 2 0 01-2 2h-3a2 2 0 01-2-2V6zM4 15a2 2 0 012-2h3a2 2 0 012 2v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3zM13 15a2 2 0 012-2h3a2 2 0 012 2v3a2 2 0 01-2 2h-3a2 2 0 01-2-2v-3z" />
        </svg>
    ),
  },
  {
    label: "Relatori",
    href: "/admin/relatori",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
    ),
  },
  {
    label: "Autori esterni",
    href: "/admin/autori",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
    ),
  },
  {
    label: "Categorie",
    href: "/admin/categorie",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
        </svg>
    ),
  },
  {
    label: "Tag",
    href: "/admin/tags",
    roles: ["admin"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
        </svg>
    ),
  },
  {
    label: "Configurazione AI",
    href: "/admin/ai-settings",
    roles: ["admin"],
    icon: (
        // Icona "chip/cpu": hub di configurazione AI (provider, catena, soglie).
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 7h10v10H7V7z" />
        </svg>
    ),
  },
  {
    label: "AI Feedback",
    href: "/admin/ai-feedback",
    roles: ["admin"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
        </svg>
    ),
  },
  {
    label: "Correzioni AI",
    href: "/admin/ai-corrections",
    roles: ["admin"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2v-4M15 3h6v6M10 14L21 3" />
        </svg>
    ),
  },
  {
    label: "WhatsApp",
    href: "/admin/whatsapp",
    roles: ["admin"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
    ),
  },
  {
    label: "Pulizia media",
    href: "/admin/media-cleanup",
    roles: ["admin"],
    icon: (
        // Icona "scopa/cestino" semantica per la pulizia file orfani sul volume.
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6M1 7h22M9 7V4a1 1 0 011-1h4a1 1 0 011 1v3" />
        </svg>
    ),
  },
  {
    label: "Code (queue)",
    href: "/admin/queue-monitor",
    roles: ["admin"],
    icon: (
        // Icona "stack/layers" per le code in elaborazione.
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14-4H5m14 8H5m14 4H5" />
        </svg>
    ),
  },
  {
    label: "AI stats",
    href: "/admin/ai-stats",
    roles: ["admin"],
    icon: (
        // Icona "chart-bar" per la dashboard provider × citation rate.
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
    ),
  },
  {
    label: "Rassegna stampa",
    href: "/admin/rassegna",
    roles: ["admin", "editor"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v12a2 2 0 002 2zm0 0a2 2 0 002-2V9h-4M7 8h6M7 12h6M7 16h4" />
        </svg>
    ),
  },
  {
    label: "Consiglio comunale",
    href: "/admin/consiglio",
    roles: ["admin"],
    icon: (
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 21h18M5 21V10m4 11V10m6 11V10m4 11V10M3 10l9-6 9 6" />
        </svg>
    ),
  },
  {
    label: "YouTube",
    href: "/admin/youtube",
    roles: ["admin"],
    icon: (
        // Icona "play-rectangle" semantica per il modulo YouTube/sitemap.
        // Preferita all'icona "lente" o "feed RSS" perche' l'utente
        // associa il modulo al canale video, non al protocollo di sync.
        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
          <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 9.5l5 2.5-5 2.5v-5z" />
        </svg>
    ),
  },
];

/** Voci che hanno senso solo sul sito storico. */
const SOLO_SITO_STORICO = new Set([
  "/admin/eventi-esterni",
  "/admin/posts",
  "/admin/home-blocks",
  "/admin/autori",
  "/admin/youtube",
]);

/** Voci che hanno senso solo sugli altri siti. */
const SOLO_ALTRI_SITI = new Set(["/admin/consiglio", "/admin/rassegna"]);

/** Nomi delle voci sugli altri siti. */
const NOMI_ALTRI_SITI: Record<string, string> = {
  "/admin": "Inizio",
  "/admin/eventi": "Attività",
  "/admin/approfondimenti": "News",
  "/admin/ai-settings": "Motori di scrittura",
  "/admin/ai-feedback": "Giudizi sui testi proposti",
  "/admin/ai-corrections": "Correzioni ai testi proposti",
  "/admin/ai-stats": "Uso dei motori",
  "/admin/queue-monitor": "Lavori in coda",
  "/admin/media-cleanup": "Pulizia dei file",
};

/** Ordine delle voci sugli altri siti: prima ciò che si usa ogni giorno. */
const ORDINE_ALTRI_SITI = [
  "/admin", "/admin/eventi", "/admin/approfondimenti", "/admin/rassegna", "/admin/consiglio",
  "/admin/pagine", "/admin/relatori", "/admin/categorie", "/admin/tags",
];

export function AdminShell({
                             user,
                             children,
                             nomeSito = "Blaise Pascal",
                             conLogo = true,
                           }: {
  user: { name?: string | null; email?: string | null; image?: string | null };
  /** Nome mostrato in testa alla barra laterale. */
  nomeSito?: string;
  /** Il logo in /logo.png è quello del sito storico: gli altri siti non lo mostrano. */
  conLogo?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  // Recuperiamo la sessione dal client
  const { data: session } = useSession();

  // Estraiamo i ruoli dell'utente
  const userRoles: string[] = (session?.user as any)?.roles || [];

  // --- EFFETTO PER GESTIRE IL REFRESH TOKEN ERROR ---
  useEffect(() => {
    if ((session as any)?.error === "RefreshTokenError") {
      // Niente alert: redirect diretto a /login (un solo "ok" non era piu' utile).
      signOut({ callbackUrl: "/login" });
    }
  }, [session]);

  // Funzione per il Federated Logout verso Keycloak
  const handleFederatedLogout = async () => {
    const idToken = (session as any)?.idToken;
    const clientId = (session?.user as any)?.clientId;
    const issuer = (session?.user as any)?.issuer;

    if (!idToken || !issuer) {
      // Niente alert: fallback silenzioso a signOut local-only verso "/".
      await signOut({ callbackUrl: "/" });
      return;
    }

    const endSessionUrl = `${issuer}/protocol/openid-connect/logout`;
    const redirectUrl = window.location.origin;

    const url = `${endSessionUrl}?client_id=${clientId}&id_token_hint=${idToken}&post_logout_redirect_uri=${encodeURIComponent(redirectUrl)}`;

    await signOut({ redirect: false }).finally(() => {
      window.location.replace(url);
    });
  };

  const isActive = (href: string) =>
      href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  // Filtriamo il menu in base ai ruoli dell'utente
  const filteredNav = NAV.filter((item) => {
    if (!item.roles || item.roles.length === 0) return true;
    return item.roles.some((role) => userRoles.includes(role));
  })
    // Ogni sito vede solo le voci che lo riguardano, con i nomi che usa.
    .filter((item) => (conLogo ? !SOLO_ALTRI_SITI.has(item.href) : !SOLO_SITO_STORICO.has(item.href)))
    .map((item) => (conLogo ? item : { ...item, label: NOMI_ALTRI_SITI[item.href] ?? item.label }));

  const posto = (href: string) => {
    const i = ORDINE_ALTRI_SITI.indexOf(href);
    return i < 0 ? ORDINE_ALTRI_SITI.length : i;
  };
  const voci = conLogo ? filteredNav : [...filteredNav].sort((a, b) => posto(a.href) - posto(b.href));
  // Sugli altri siti le voci tecniche stanno in fondo, sotto un titolo.
  const primaTecnica = conLogo ? undefined : voci.find((v) => !ORDINE_ALTRI_SITI.includes(v.href))?.href;

  useEffect(() => { setMobileOpen(false); }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [mobileOpen]);

  const currentLabel = voci.find((n) => n.href !== "/admin" && isActive(n.href))?.label ?? voci.find((n) => isActive(n.href))?.label ?? "Area riservata";

  const SidebarInner = (
      <>
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between">
          <Link href="/admin" className="flex items-center gap-2">
            {conLogo && <img src="/logo.png" alt="" className="h-9 w-auto rounded" />}
            <div className="leading-tight text-left">
              <span className="text-[10px] uppercase tracking-wider text-white/60 block">{conLogo ? "Admin" : "Area riservata"}</span>
              <span className="text-sm font-bold text-white">{nomeSito}</span>
            </div>
          </Link>
          <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Chiudi il menu"
              className="md:hidden p-1.5 rounded text-white/60 hover:text-white hover:bg-white/10"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {voci.map((item) => (
              <Fragment key={item.href}>
              {item.href === primaTecnica && <p className="menu-gruppo">Impostazioni</p>}
              <Link
                  href={item.href}
                  // py-3 su mobile (<768px) per portare il touch target a >=44px
                  // — su desktop torniamo a py-2.5 per densita' tipica admin.
                  // Cfr. AUDIT_MOBILE_ADMIN.md fix #3.
                  className={`flex items-center gap-3 px-3 py-3 md:py-2.5 rounded-lg text-sm font-medium transition-colors ${
                      isActive(item.href)
                          ? "bg-white/15 text-white"
                          : "text-white/60 hover:text-white hover:bg-white/5"
                  }`}
              >
                {conLogo && item.icon}
                {item.label}
              </Link>
              </Fragment>
          ))}
        </nav>

        <div className="border-t border-white/10 px-4 py-4 space-y-2">
          <div className="md:hidden pb-2 border-b border-white/10 text-left">
            <div className="text-xs text-white/80 truncate">{user.name ?? user.email}</div>
            <button
                onClick={handleFederatedLogout}
                className="mt-2 text-xs font-medium text-red-300 hover:text-red-200"
            >
              Esci
            </button>
          </div>
          <Link href="/" className="block text-xs text-white/40 hover:text-white/70 transition-colors text-left">
            ← Torna al sito
          </Link>
        </div>
      </>
  );

  return (
      <div className={`fixed inset-0 z-[100] flex h-dvh bg-neutral-100 ${conLogo ? "" : `admin-sito ${testo.variable}`}`}>
        <aside className="hidden md:flex flex-col w-60 bg-[#0f2235] text-white shrink-0">
          {SidebarInner}
        </aside>

        {mobileOpen && (
            <>
              <div
                  onClick={() => setMobileOpen(false)}
                  className="md:hidden fixed inset-0 bg-black/60 z-[110] animate-[fade-in_0.15s_ease-out]"
              />
              <aside
                  className="md:hidden fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-[#0f2235] text-white z-[120] flex flex-col shadow-2xl animate-[slide-in-left_0.2s_ease-out]"
              >
                {SidebarInner}
              </aside>
            </>
        )}

        <div className="flex-1 flex flex-col min-w-0">
          <header className="bg-white border-b border-neutral-200 px-4 sm:px-6 py-3 flex items-center gap-3 shrink-0 shadow-sm">
            <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Apri il menu"
                className="md:hidden -ml-1 p-2 rounded-lg text-[#1a3a5c] hover:bg-neutral-100"
            >
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>

            <h1 className="text-base sm:text-lg font-bold text-[#1a3a5c] truncate flex-1 min-w-0 text-left">
              <span className="hidden sm:inline">{conLogo ? "Pannello di Amministrazione" : currentLabel}</span>
              <span className="sm:hidden">{currentLabel}</span>
            </h1>

            <div className="hidden sm:flex items-center gap-4 flex-shrink-0">
              <span className="text-sm text-neutral-500 truncate max-w-[180px]">{user.name ?? user.email}</span>
              <button
                  onClick={handleFederatedLogout}
                  className="text-xs font-medium text-red-600 hover:text-red-800 transition-colors"
              >
                Esci
              </button>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 bg-neutral-50 text-left">
            <SitoAdminProvider value={{ storico: conLogo, nome: nomeSito }}>{children}</SitoAdminProvider>
          </main>
        </div>
      </div>
  );
}
