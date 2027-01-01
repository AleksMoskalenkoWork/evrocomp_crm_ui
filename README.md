# Єврокомп CRM UI

Turnkey CRM web application built with **Angular 21.2** (standalone components, Signals, OnPush, Reactive Forms), **Angular Material 21.2**, **Highcharts 13**, **TypeScript 5.9**, **Supabase** (PostgreSQL + RLS + Edge Functions), **Vitest 4**, and **Playwright** with **`@axe-core/playwright`** WCAG AA checks.

## Prerequisites

- **Node.js**: `>=20.19.0`
- **npm**: `11+`

## Main Modules

- **Dashboard** — period analytics, KPIs, trends, and Highcharts visualizations (`sales`, `service`, payments, top products, technicians)
- **Catalog** — product CRUD, stock levels, pricing, markup (permission-gated), DB-verified 6-digit SKU generation
- **Sales** — order creation, cart with stock validation, discounts, status updates, archiving with undo, A4 (2 × A5) print
- **Service** — repair intake, diagnostics, work log, status lifecycle, archiving with undo, A4 (2 × A5) print
- **Archive** — unified sales/service archive, restore, permanent delete (permission-gated), reprint
- **Admin** — staff management, roles, and per-user permission overrides backed by the `admin-users` Supabase Edge Function
- **Account** — personal profile editing and password change

## Scripts

```powershell
# Development server
npm start

# Production build
npm run build

# Strict TypeScript typecheck (app, unit specs, E2E)
npm run typecheck

# Unit tests (Vitest)
npm test -- --watch=false

# E2E & WCAG AA accessibility tests (Playwright + Axe)
npm run test:e2e
npm run test:e2e:ui
npm run test:e2e:headed

# Prettier formatting
npm run format
npm run format:check
```

## Documentation & Standards

- QA test cases: [`docs/qa-test-cases.md`](docs/qa-test-cases.md)
- Supabase setup: [`supabase/README.md`](supabase/README.md)
- Engineering rules & skills: `.agents/rules/` and `.agents/skills/`
