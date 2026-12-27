# Multi-stage build per Next.js standalone
FROM node:20-alpine AS base

# ── Dipendenze ──────────────────────────────────────────────
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --ignore-scripts

# ── Build ───────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

# Le variabili NEXT_PUBLIC_* vengono lette a build-time
ARG NEXT_PUBLIC_API_URL=https://cms.ccpascal.cloud
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}

# Identificativo del sito per cui si costruisce l'immagine (vuoto = sito storico)
ARG NEXT_PUBLIC_SITE_ID=
ENV NEXT_PUBLIC_SITE_ID=${NEXT_PUBLIC_SITE_ID}

# API_URL_SERVER usato dalle rewrites per il proxy server-side (interno Docker)
ARG API_URL_SERVER=http://cms-backend:8080
ENV API_URL_SERVER=${API_URL_SERVER}

# Abilita standalone output per Docker
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# ── Runtime ─────────────────────────────────────────────────
FROM base AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
# TZ allineato al fuso italiano per evitare hydration mismatch su date
# renderizzate via toLocaleDateString (React error #418).
ENV TZ=Europe/Rome

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copia solo il necessario per standalone
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# ── Backend API (runtime) ──────────────────────────────────
# Usato dal proxy autenticato /api/cms/[...path] e da server components.
# Le rewrites (baked a build-time) usano il valore del builder stage.
# Questo serve al codice server-side a runtime.
ENV API_URL_SERVER="http://cms-backend:8080"

# ── Auth.js runtime env ────────────────────────────────────
# Tutte queste variabili DEVONO essere passate via docker-compose:
#   AUTH_URL              – URL pubblico (https://ccpascal.cloud)
#   AUTH_SECRET           – Segreto per cookie/token (openssl rand -base64 32)
#   AUTH_KEYCLOAK_ID      – Client ID Keycloak
#   AUTH_KEYCLOAK_SECRET  – Client Secret Keycloak
#   AUTH_KEYCLOAK_ISSUER  – https://login.ccpascal.cloud/realms/ccpascal
#   AUTH_TRUST_HOST       – "true"
ENV AUTH_URL="https://ccpascal.cloud"
ENV AUTH_TRUST_HOST="true"

CMD ["node", "server.js"]
