"use client";
export const dynamic = "force-dynamic";
import { signIn, useSession } from "next-auth/react";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const { status } = useSession();
  const router = useRouter();
  const hasFired = useRef(false);

  useEffect(() => {
    // 1. Se l'utente risulta già autenticato, lo mandiamo direttamente in admin
    if (status === "authenticated") {
      router.replace("/admin");
      return;
    }

    // 2. Se non è autenticato e non abbiamo ancora fatto partire il redirect
    if (status === "unauthenticated" && !hasFired.current) {
      hasFired.current = true;

      // Facciamo partire il flusso OAuth sicuro verso Keycloak
      // callbackUrl: dove tornare DOPO che Keycloak ha confermato l'identità
      signIn("keycloak", { callbackUrl: "/admin" });
    }
  }, [status, router]);

  return (
      <div className="flex h-screen w-full flex-col items-center justify-center bg-[#f9fafb]">
        <div className="text-center">
          {/* Spinner istituzionale Centro Culturale Blaise Pascal */}
          <div className="mb-6 inline-block h-12 w-12 animate-spin rounded-full border-4 border-solid border-[#1a3a5c] border-r-transparent align-[-0.125em]"></div>

          <h2 className="text-xl font-bold text-[#1a3a5c] animate-pulse">
            Verifica dell'identità...
          </h2>
          <p className="mt-2 text-sm text-neutral-500">
            Ti stiamo trasferendo al portale di autenticazione.
          </p>
        </div>
      </div>
  );
}