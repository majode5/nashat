# نشاط (Nashat)

**كل دورات وأنشطة أطفالكم، بمكان واحد** — a marketplace connecting parents with local
instructors, coaches and activity centers offering children's courses. Launching in
Baqa al-Gharbiyye, Jatt and Zemer, built to expand to more cities without code changes.

> **Status:** Stage 7 of 8 (communication & reviews: parent ↔ instructor messages with moderation, in-app notifications, reviews with replies and reports) is complete. See
> [docs/PROJECT_STATUS.md](docs/PROJECT_STATUS.md).

## Tech stack

| Concern         | Choice                                                                                   |
| --------------- | ---------------------------------------------------------------------------------------- |
| Framework       | Next.js 16 (App Router, React 19, Server Components)                                     |
| Language        | TypeScript (strict)                                                                      |
| Styling         | Tailwind CSS v4, tokens generated from the brand config                                  |
| Database / Auth | PostgreSQL via Supabase (row-level security on every table)                              |
| Validation      | Zod 4                                                                                    |
| Icons           | Lucide                                                                                   |
| Tests           | Vitest + Testing Library (unit), PostgreSQL integration tests, Playwright + axe (E2E) |

## Quick start

```bash
npm install
npm run dev                     # http://localhost:3000
```

No configuration is needed for development: without `DATABASE_URL` the app
starts an in-memory PostgreSQL (PGlite) built from the real migrations, with
clearly marked **demo data** (fictional instructors, 28 courses, reviews), and
sign-in works locally too — demo accounts use the password `demo-1234`
(listed on `/login`).
Connecting a real Supabase database is described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Common commands

| Command                                     | What it does                                                                           |
| ------------------------------------------- | -------------------------------------------------------------------------------------- |
| `npm run dev`                               | Development server                                                                     |
| `npm run build` / `npm start`               | Production build / server                                                              |
| `npm run check`                             | Typecheck + lint + unit + integration tests (embedded DB)                              |
| `npm run test:db`                           | Rebuilds a throwaway local PostgreSQL DB from migrations and runs DB integration tests |
| `npm run test:e2e`                          | Builds and starts the app, then runs the Playwright end-to-end suite                   |
| `npm run security:bundle`                   | After a build: fails if a server secret reached the browser bundle                     |
| `npm run db:apply -- --seed`                | Applies migrations (+ reference seeds) to `$DATABASE_URL`                              |
| `npm run db:demo` / `npm run db:demo:purge` | Loads / removes demo data in `$DATABASE_URL`                                           |
| `npm run demo:covers`                       | Regenerates the illustrated demo cover images                                          |
| `npm run format`                            | Prettier                                                                               |

## Documentation

| Document                                    | Contents                                                               |
| ------------------------------------------- | ---------------------------------------------------------------------- |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md)     | Layers, module boundaries, folder structure, security model, decisions |
| [DATABASE.md](docs/DATABASE.md)             | Schema, relationships, constraints, RLS, migrations                    |
| [BUSINESS_RULES.md](docs/BUSINESS_RULES.md) | Pricing, commission, trial, publication, bookings, messaging, reviews  |
| [API.md](docs/API.md)                       | Server actions / route handlers and their contracts                    |
| [DEVELOPMENT.md](docs/DEVELOPMENT.md)       | Local setup, branding, adding/modifying features, testing              |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md)         | Environments, secrets, migrations, backups, pre-launch checklist       |
| [SECURITY.md](docs/SECURITY.md)             | Threat model, protections, automated checks, review findings           |
| [CHANGELOG.md](docs/CHANGELOG.md)           | Version history                                                        |
| [PROJECT_STATUS.md](docs/PROJECT_STATUS.md) | Completed vs pending features, stage plan                              |
