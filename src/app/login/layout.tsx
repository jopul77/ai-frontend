import type { Metadata } from "next";

/**
 * Layout di /login con il solo scopo di dichiarare i metadata: la pagina
 * stessa e' un Client Component ("use client") e non puo' esportare
 * `metadata`. /login non e' bloccata da robots.txt (che disallowa solo
 * /admin/, /api/, ...), quindi senza questo noindex Google potrebbe
 * indicizzare la pagina di login — contenuto privo di valore SEO e
 * potenziale "duplicato" di redirect verso /admin.
 */
export const metadata: Metadata = {
  title: "Accedi",
  robots: { index: false, follow: false },
  alternates: { canonical: "/login" },
};

export default function LoginLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return children;
}
