# Evrocomp CRM UI — Project Instructions

## Project Overview
Turnkey CRM web application built with **Angular 21.2**, **Angular Material 21.2**, **Highcharts 13**, **RxJS 7.8**, **TypeScript 5.9**, **Vitest 4**, **Playwright 1.66** + **`@axe-core/playwright`**, and **Supabase** (PostgreSQL SQL migrations & Edge Functions).

- **Node version**: `>=20.19.0` (packageManager: `npm@11.21.3`)
- **Formatting**: Prettier (`printWidth: 100`, `singleQuote: true`, Angular HTML parser)
- **Strictness**: `strict`, `noImplicitOverride`, `noPropertyAccessFromIndexSignature`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `strictInjectionParameters`, `strictInputAccessModifiers`, `strictTemplates`

## Repository Map
- `src/app/core/` — singleton services (`auth.service.ts`, `crm-store.service.ts`, `supabase.service.ts`, `admin-users.service.ts`, `notification.service.ts`), guards (`auth.guard.ts`), models (`models.ts`), RBAC (`permissions.ts`), validators (`validators.ts`), and co-located `*.spec.ts` unit tests
- `src/app/pages/` — lazy-loaded feature pages: `account`, `admin`, `archive`, `catalog`, `dashboard`, `login`, `sales`, `service`, `shell`
- `src/app/shared/` — reusable UI components (`brand-mark`, `confirm-dialog`, `print-a5-dialog`)
- `e2e/` — Playwright suite with `fixtures/` (`crm.fixture.ts`), `helpers/` (`a11y.ts`, `test-data.ts`), `pages/` (Page Object Models), and `*.spec.ts`
- `supabase/` — `migrations/` (PostgreSQL SQL migrations), `functions/admin-users/` (Deno Edge Function), `config.jsonc`
- `docs/` — QA test cases and project documentation (`qa-test-cases.md`)

## Standard Commands
- Dev server: `npm start` (`ng serve`)
- Production build: `npm run build` (`ng build`)
- Unit tests (Vitest): `npm test` (`ng test`)
- E2E tests (Playwright): `npm run test:e2e`
- E2E interactive UI / headed: `npm run test:e2e:ui` / `npm run test:e2e:headed`

## CRM Domain Invariants
- Keep cross-module data consistent across **catalog stock**, **pricing/discounts**, **sales**, **service lifecycle**, **archiving**, and **A5 printing**.
- Respect centralized RBAC rules in `src/app/core/permissions.ts` and mirror enforcement in Supabase RLS policies / Edge Functions (never rely solely on UI visibility).
- Preserve all accessibility checks (`@axe-core/playwright`) and deterministic Supabase mocking in E2E tests (`e2e/helpers/test-data.ts`).

## Portable Fullstack Customization Kit (`.agents/`)
This repository also carries a reusable fullstack JS/TS kit under `.agents/` (including NestJS + Prisma modules for turnkey sibling/future projects):

### Rules (`.agents/rules/`, loaded on demand via `model_decision`)
- `typescript-standards.md` — strict TypeScript rules and formatting conventions
- `angular-frontend.md` — Angular v20+/v21 standalone/Signals/Material/WCAG rules
- `nestjs-backend.md` — Node.js + NestJS modular API, DTO, RBAC, and testing rules
- `postgres-prisma-sql.md` — PostgreSQL, Prisma ORM, SQL migrations, indexing, and RLS rules
- `playwright-qa.md` — Playwright POM/fixtures, Axe a11y, and manual QA test design rules
- `product-ba-ux.md` — solo turnkey BA, domain edge cases, and UI/UX workflow rules

### Skills (`.agents/skills/`)
- `turnkey-feature-delivery` — end-to-end delivery from BA/DB/API to Angular UI & verification
- `angular-feature-scaffold` — scaffold Angular 21 standalone pages, components, services, and specs
- `nestjs-module-scaffold` — scaffold NestJS feature module with DTOs, guards, Prisma, and tests
- `postgres-prisma-migration` — author and verify safe Prisma or Supabase PostgreSQL migrations
- `playwright-e2e-suite` — design, write, and debug Playwright + Axe E2E suites
- `pre-release-audit` — pre-release hygiene, build, tests, security, DB, and Go/No-Go checklist
