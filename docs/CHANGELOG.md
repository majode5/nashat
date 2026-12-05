# Changelog

All notable changes are documented here. Format: [Keep a Changelog](https://keepachangelog.com/).

## [0.1.0] — 2026-12-05 — Stage 1: Architecture & foundation

### Added
- Next.js 16 + TypeScript (strict) + Tailwind v4 project with ESLint module-boundary rules, Prettier, Vitest.
- Centralized brand configuration (`src/config/brand`): name «نشاط», palette, typography, radii, logo.
- Logo mark («ن» + ball) shared by the React component and the `/brand/logo-mark.svg` favicon route.
- Design system: Button, LinkButton, Input, Textarea, Select, Checkbox, FormField, Badge, Card,
  Alert, Avatar, Skeleton, Spinner, EmptyState, Separator, RatingStars; Logo, PriceTag;
  layout shell (header, footer, container, skip link); `/design-system` style guide.
- Full RTL Arabic foundation: locale config, typed message catalog, Arabic/₪ formatting utilities.
- Configuration modules: validated public/server env, site, navigation, platform-settings registry.
- Database schema (10 migrations): users & profiles, catalog, courses, subscriptions, settings,
  bookings, payments, commissions, refunds, settlements, append-only ledger, messaging, reviews,
  notifications, audit log; constraints, indexes, guard triggers and RLS on every table.
- Reference seed: Triangle region, 3 initial cities, 16 categories, 3 plans, booking add-on, settings.
- Supabase clients (server/browser/admin), `AppError` model, shared Zod validators.
- Tests: 65 unit/component tests, 17 PostgreSQL integration tests; local DB verification script.
- Documentation set in `docs/` and per-module READMEs.
