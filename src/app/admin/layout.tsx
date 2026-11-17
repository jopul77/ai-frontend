import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { SessionProvider } from "@/components/admin/SessionProvider";
import { AdminShell } from "@/components/admin/AdminShell";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin — CC Blaise Pascal" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  // Fallback: se il middleware non ha fatto il redirect, lo facciamo qui
  if (!session?.user) redirect("/api/auth/signin?callbackUrl=/admin");

  return (
    <SessionProvider>
      <AdminShell user={session.user}>{children}</AdminShell>
    </SessionProvider>
  );
}
