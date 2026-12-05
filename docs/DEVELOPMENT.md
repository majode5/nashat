# Development guide

## Prerequisites

- Node.js ≥ 20.9 (22 recommended, see `.nvmrc`)
- A Supabase project (cloud) **or** the Supabase CLI with Docker for a local stack
- Optional: PostgreSQL 15+ locally for `npm run test:db`

## Setup

```bash
npm install
cp .env.example .env.local
npm run dev
```

### Database on Supabase

The migrations live in `database/migrations` and follow Supabase CLI naming.

**Option A — Supabase CLI (recommended):**

```bash
npx supabase init                    # once; creates supabase/
rm -rf supabase/migrations && ln -s ../database/migrations supabase/migrations
npx supabase link --project-ref <ref>
npx supabase db push                 # applies migrations
psql "$DATABASE_URL" -f database/seeds/0001_reference_data.sql
```

**Option B — psql:** `DATABASE_URL=<connection string> npm run db:apply -- --seed`

Then put the project URL and anon key in `.env.local` (and the service-role key
for scheduled jobs).

### Verifying the schema locally (no Supabase needed)

```bash
ADMIN_DATABASE_URL=postgresql://postgres:postgres@localhost:5432/postgres npm run test:db
```

## Quality gates

`npm run check` (typecheck + lint + unit tests) and `npm run test:db` must pass
before every commit. ESLint enforces module boundaries.

## Branding

Edit `src/config/brand/brand.config.ts`:

- **Name / tagline / description** → used in UI, metadata and the logo.
- **Colors** → Tailwind tokens update automatically (`bg-primary-700`, `text-ink`, …).
  Run `npm test`: the brand test fails if a change breaks WCAG AA contrast.
- **Logo** → colors in `logo`, geometry in `logo.ts` (used by `<LogoMark>` and the favicon route).
- **Fonts** → change `typography` *and* the imports in `src/app/fonts.ts` (fontsource packages).

The living style guide is at `/design-system` (development only).

## Adding a feature

1. Create `src/features/<name>/` with `README.md` (purpose, owned tables, dependencies).
2. Database changes: new migration file + RLS policies + DB integration tests.
3. Pure rules in `domain/` (unit-tested), inputs in `validators/`, queries in
   `repositories/`, use cases in `services/`, adapters in `actions/`.
4. Export the client-safe API from `index.ts`, server API from `server.ts`.
5. Add UI strings to `src/i18n/messages/ar.ts`.
6. Add routes under `src/app` that compose the feature's components.
7. Update `docs/` (BUSINESS_RULES, API, DATABASE, PROJECT_STATUS, CHANGELOG).

## Modifying an existing feature

- Change code only inside that feature; consumers rely on its public API — keep it
  stable or update callers in the same change.
- Never edit an applied migration; add a new one.
- Run the feature's tests plus `npm run check` and `npm run test:db`.

## Payment providers

Payments go through a `PaymentProvider` interface in `src/features/payments/providers`
(Stage 5). The `simulated` adapter is the default (`PAYMENT_PROVIDER=simulated`).
To add a provider: implement the interface in a new adapter file, register it in the
provider registry, add its key to the `PAYMENT_PROVIDER` enum in `src/config/env.server.ts`,
and store credentials as server-only environment variables. Bookings do not change.

## Coding conventions

- TypeScript strict, no `any`; Zod for runtime validation.
- Money in agorot, rates in basis points, dates as `YYYY-MM-DD` strings.
- Use logical CSS utilities (`ms-*`, `pe-*`, `start-*`, `end-*`) — never `ml-`/`right-`.
- UI text comes from the message catalog, formatting from `src/utils/format`.
- Small files; one component or concern per file; document non-obvious decisions.
