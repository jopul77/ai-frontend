import NextAuth from "next-auth";
import Keycloak from "next-auth/providers/keycloak";
import { jwtDecode } from "jwt-decode";

/**
 * Ruoli dell'utente come li usa l'area admin ("admin", "editor").
 * I realm nuovi li chiamano CMS_ADMIN e CMS_EDITOR: qui si aggiunge il nome
 * breve, lasciando quelli originali.
 */
function ruoliDi(realm: unknown): string[] {
  const ruoli = Array.isArray(realm) ? realm.filter((r): r is string => typeof r === "string") : [];
  const brevi: Record<string, string> = { CMS_ADMIN: "admin", CMS_EDITOR: "editor" };
  const out = new Set(ruoli);
  for (const r of ruoli) if (brevi[r]) out.add(brevi[r]);
  return [...out];
}


export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,

  providers: [
    Keycloak({
      clientId: process.env.AUTH_KEYCLOAK_ID!,
      clientSecret: process.env.AUTH_KEYCLOAK_SECRET!,
      issuer: process.env.AUTH_KEYCLOAK_ISSUER!,
    }),
  ],

  pages: {
    signIn: '/login',
  },

  callbacks: {
    authorized({ auth: session }) {
      return !!session?.user;
    },

    async jwt({ token, account }) {
      // --- PRIMO LOGIN ---
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.idToken = account.id_token;
        token.expiresAt = account.expires_at;

        try {
          const decoded = jwtDecode(account.access_token as string) as any;
          token.roles = ruoliDi(decoded.realm_access?.roles);
        } catch (e) {
          token.roles = [];
        }

        return token;
      }

      // --- TOKEN ANCORA VALIDO ---
      const expiresAt = token.expiresAt as number | undefined;
      if (expiresAt && Date.now() < expiresAt * 1000) {
        return token;
      }

      // --- TOKEN SCADUTO: REFRESH ---
      try {
        const issuer = process.env.AUTH_KEYCLOAK_ISSUER!;
        const tokenUrl = `${issuer}/protocol/openid-connect/token`;

        const rt: string = typeof token.refreshToken === "string" ? token.refreshToken : "";

        const params: Record<string, string> = {
          client_id: process.env.AUTH_KEYCLOAK_ID!,
          client_secret: process.env.AUTH_KEYCLOAK_SECRET!,
          grant_type: "refresh_token",
          refresh_token: rt,
        };

        const res = await fetch(tokenUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams(params),
        });

        const data = await res.json();

        // Se Keycloak risponde con un errore (es. refresh token non più attivo)
        if (!res.ok) {
          throw data;
        }

        return {
          ...token,
          accessToken: data.access_token,
          refreshToken: data.refresh_token ?? token.refreshToken,
          idToken: data.id_token ?? token.idToken,
          expiresAt: Math.floor(Date.now() / 1000 + data.expires_in),
          error: null, // Puliamo eventuali errori precedenti
        };
      } catch (error) {
        console.error("Error refreshing access token", error);
        // Fondamentale: restituiamo l'errore nel token affinché la sessione lo veda
        return { ...token, error: "RefreshTokenError" };
      }
    },

    async session({ session, token }) {
      const customSession = session as any;

      customSession.accessToken = token.accessToken;
      customSession.idToken = token.idToken;
      // Passiamo l'errore alla sessione così il frontend può reagire
      customSession.error = token.error;

      if (session.user) {
        (session.user as any).roles = token.roles;
        (session.user as any).clientId = process.env.AUTH_KEYCLOAK_ID;
        (session.user as any).issuer = process.env.AUTH_KEYCLOAK_ISSUER;
      }

      return session;
    },
  },
});