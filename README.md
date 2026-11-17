# Frontend — Next.js 15 + TypeScript + Tailwind

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

Apri http://localhost:3000.

Il backend Quarkus deve essere in esecuzione su http://localhost:8080
(configurabile via `NEXT_PUBLIC_API_URL`).

## Scripts

- `npm run dev` — dev server con HMR
- `npm run build` — build di produzione
- `npm run start` — serve la build
- `npm run lint` — linting
- `npm run type-check` — solo TypeScript
- `npm run api:generate` — genera tipi da OpenAPI del backend

## Struttura

```
src/
├── app/             # App Router (RSC + client components)
│   ├── layout.tsx
│   ├── page.tsx     # Home (RSC, ISR 60s)
│   └── globals.css
└── lib/
    └── api.ts       # Client fetch tipizzato verso il backend Quarkus
```

## Cosa manca (prossime sessioni)

- [ ] Pagine: `/posts/[slug]`, `/categoria/[slug]`, `/tag/[slug]`, `/ricerca`
- [ ] Pagine CPT: `/approfondimenti/[slug]`, `/eventi/[slug]`, `/eventi/relatore/[slug]`
- [ ] Pagine statiche (pages)
- [ ] Podcast player
- [ ] Middleware Next.js per i redirect 301 da url_aliases
- [ ] Sitemap + robots.txt
- [ ] Login admin (NextAuth Credentials → /auth/login)
- [ ] Dashboard admin (editor, form ACF-equivalenti, media library)
- [ ] Form builder e submission (sostituto WPForms)
- [ ] Cookie banner Iubenda (solo script esterno)
