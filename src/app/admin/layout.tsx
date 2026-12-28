import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SessionProvider } from "@/components/admin/SessionProvider";
import { AdminShell } from "@/components/admin/AdminShell";
import type { Metadata } from "next";
import { getSiteProfile } from "@/lib/site";
import { isTemaStorico } from "@/lib/pagine-fisse";

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSiteProfile();
  return { title: (await isTemaStorico()) ? "Admin — CC Blaise Pascal" : `Admin — ${site.name || "Sito"}` };
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // Fallback: se il middleware non ha fatto il redirect, lo facciamo qui
  if (!session?.user) redirect("/api/auth/signin?callbackUrl=/admin");

  const site = await getSiteProfile();
  const storico = await isTemaStorico();

  return (
    <SessionProvider>
      <AdminShell
        user={session.user}
        nomeSito={storico ? "Blaise Pascal" : site.name || "Sito"}
        conLogo={storico}
      >
        {children}
      </AdminShell>
    </SessionProvider>
  );
}
