# Security review (Stage 8)

_Reviewed 2026-12-06 against version 0.8.0._ This document records what protects
the platform, how each protection is tested, and what was found and fixed in the
Stage 8 review. The design itself is described in
[ARCHITECTURE.md § 5](ARCHITECTURE.md#5-security-model).

## 1. What we protect, from whom

| Asset                                   | Threat                                                                | Main protections                                                                                   |
| --------------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Children's data (first name, birth date) | Another parent, an instructor without a booking, a visitor            | RLS (own children only; instructors see a child only through a booking), minimal fields          |
| Accounts                                | Password guessing, session theft, privilege escalation                | Rate limits, httpOnly/secure cookies, role in the DB guarded by triggers, `requireUser` everywhere |
| Money (bookings, payments, ledger)      | Forged payment results, tampering with prices or commission           | Signed webhooks only, DB functions with snapshots, append-only ledger, server-only functions       |
| Private messages                        | Reading other people's conversations, moving parents off the platform | RLS per participant, held messages hidden from the recipient until approved                       |
| Administration                          | Non-admins calling admin actions                                      | `assert_admin()` in every `admin_*` function, audit log in the same transaction                    |
| Server secrets                          | Leaking into the browser or the repository                            | `env.server.ts` (server-only import), bundle scan in CI, `.env*` git-ignored                       |
| The site itself                         | XSS, clickjacking, open redirects, CSRF                               | Nonce CSP, `frame-ancestors 'none'`, same-site `next=` only, Server Actions origin check           |

## 2. Layers of authorization

Every protected action is checked **three times**, so one mistake is not enough:

1. **Page / Server Action / route** — `requireUser({ roles })` or `getCurrentUser()`
   resolves the session on the server (never only in a layout or the proxy).
2. **Service** — the use case checks the role and ownership again.
3. **Database** — the request runs as `anon` or `authenticated` with the user's id,
   so row-level security and guard triggers apply; business operations are
   `SECURITY DEFINER` functions that re-check `auth.uid()` and the role.

## 3. Database privileges (tested)

`tests/integration/database/privileges.test.ts` (run by `npm run test:db` and CI) fails
when any of these change without review:

- Every `SECURITY DEFINER` function pins `search_path` (no schema-hijacking).
- **Functions visitors can call** — an allowlist of 27; each is read-only, a trigger
  function (PostgreSQL refuses direct calls), scoped to `auth.uid()` (matches nothing for
  a visitor) or starts with a role check. The test calls the ones that change data as
  `anon` and expects `admin_required`, `not_authenticated` or `parents_only`.
- **Functions signed-in users can call** — an allowlist of 29 more; each checks the
  caller's role or ownership inside.
- **Server-only** — 38 functions (payment results, refunds, commission, maintenance,
  notifications, audit writes, rate limits) cannot be executed by `anon` or
  `authenticated` at all.
- Row-level security is enabled on every table (`schema-integrity.test.ts`), and
  `access-control.test.ts` checks the policies with real rows.
- `anon`/`authenticated` hold no `TRUNCATE`, `REFERENCES` or `TRIGGER` privilege, and
  cannot write to the public views (see finding F-1).

## 4. Web protections

| Protection                 | Where                                   | Notes                                                                                                                                                |
| -------------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Content-Security-Policy    | `src/proxy.ts`, `src/lib/security/csp.ts` | A fresh nonce per request; `script-src 'self' 'nonce-…' 'strict-dynamic'` (no inline scripts without the nonce), `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `upgrade-insecure-requests` behind HTTPS. Images/connections limited to the site and the Supabase project. |
| Other headers              | `next.config.ts`                        | `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy: same-origin`, HSTS (2 years) in production. |
| CSRF                       | Next.js Server Actions                   | POST only, `Origin` must match the host; cookies are `SameSite=Lax`.                                                                                  |
| Open redirects             | `safeRedirectPath`                      | `?next=` accepts same-site paths only (E2E: `next=//evil.example` stays on the site).                                                                 |
| XSS                        | React escaping + CSP                    | No `dangerouslySetInnerHTML` with user content; user text (messages, reviews) is rendered as text.                                                    |
| Rate limits                | `src/lib/rate-limit`                    | Sign-in (per e-mail 10 / 10 min, per IP 30 / 10 min), sign-up, password reset/change, conversations, messages, reviews, bookings. Keys are hashed.   |
| Scheduled job              | `/api/cron/maintenance`                 | `Authorization: Bearer <CRON_SECRET>`, constant-time comparison; 401 otherwise, 503 if unset.                                                          |
| Payment notifications      | `/api/payments/webhooks/[provider]`     | HMAC-SHA256 signature, constant-time comparison, 403 on a bad signature, idempotent.                                                                  |
| Uploads                    | `src/lib/storage`                       | Magic-byte check, ≤ 5 MB, re-encoded to WebP, metadata (GPS) stripped, own folder only.                                                               |

## 5. Secrets

- Only `NEXT_PUBLIC_*` values reach the browser. Server secrets are read in
  `src/config/env.server.ts`, which cannot be imported by client code.
- `npm run security:bundle` (after `npm run build`; also in CI) fails if the browser
  bundle mentions a secret variable, a connection string, a private key, or the
  **value** of any secret present during the build.
- Production refuses unsafe combinations at start-up: the embedded database without
  `ALLOW_EMBEDDED_DATABASE`, the local sign-in without `AUTH_SECRET` (≥ 32), online
  simulated payments without `PAYMENT_WEBHOOK_SECRET` (≥ 32).
- No raw card data is ever received: a real provider's hosted page collects it.

## 6. Privacy and data minimisation

- Children: first name and birth date only (no ID number, photo or school).
- Parents: name, e-mail, optional phone and town. Instructors publish only what they
  choose, with explicit consent for contact details.
- Rate-limit keys are hashed (no raw e-mails or IP addresses stored).
- The audit log records who changed what (needed for accountability) and is never
  purged by the demo cleanup.

## 7. Automated checks

| Check                                         | Command                            |
| --------------------------------------------- | ---------------------------------- |
| Unit, component and embedded-DB tests         | `npm run check`                    |
| RLS, privileges, functions on real PostgreSQL | `npm run test:db`                  |
| End-to-end: roles, access control, headers, accessibility (axe, WCAG 2.1 AA), responsiveness | `npm run test:e2e` |
| Secrets in the browser bundle                 | `npm run build && npm run security:bundle` |
| Vulnerable dependencies                       | `npm audit` (0 found on 2026-12-06, including dev dependencies) |

All of them run in `.github/workflows/ci.yml` on every pull request.

## 8. Findings of the Stage 8 review

| #   | Finding                                                                                                                                                                                                                     | Severity        | Status |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ------ |
| F-1 | Supabase's default grants gave `anon`/`authenticated` `TRUNCATE`, `REFERENCES` and `TRIGGER` on every table (TRUNCATE ignores RLS and row triggers) and write privileges on the public views (views run with the owner's rights). Not reachable through the Supabase API, and the views are not updatable today. | Low (defence in depth) | Fixed: migration `20261212000100_privilege_hardening`, tested. |
| F-2 | No Content-Security-Policy.                                                                                                                                                                                                 | Medium          | Fixed: nonce-based CSP per request (ADR-18), tested in E2E. |
| F-3 | Accessibility: course facts list markup, account-menu and header-icon labels not matching their visible text, low-contrast disabled fields in the course editor.                                                            | Medium (WCAG AA) | Fixed; axe runs in E2E on every role's pages. |
| F-4 | The browser downloaded the validation library (zod, ~36 KB compressed) on every page because the course editor imported one constant from a validator file.                                                                 | Performance     | Fixed: the constant moved to `domain/schedule.ts`; the bundle contains no zod. |
| F-5 | Phone numbers in Arabic messages were displayed with their digit groups reversed (`050-123 4567` → `4567 050-123`), which also made held messages harder for administrators to judge.                                         | Low             | Fixed: number runs isolated left-to-right (`BidiText`). |

### Accepted / for launch

- `style-src 'unsafe-inline'` remains (React style attributes, e.g. avatar sizes). Inline
  styles cannot run scripts; tightening needs nonce-aware styling everywhere.
- The simulated payment provider must be replaced by a certified provider before real
  money is taken; its checkout origin must then be added to `form-action`/`connect-src`.
- Supabase Auth's own rate limits and CAPTCHA (dashboard settings) should be enabled.
- Monitoring/alerting and an external uptime check on `/api/health` are deployment tasks
  (see DEPLOYMENT.md).
