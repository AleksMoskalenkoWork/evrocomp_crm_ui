---
name: turnkey-feature-delivery
description: >-
  Guides end-to-end delivery of a fullstack JavaScript/TypeScript feature from business requirements through PostgreSQL schema, NestJS/Supabase backend, Angular Material UI, and Playwright verification. Use when implementing a complete feature spanning multiple layers or building a turnkey module.
---

# Turnkey Feature Delivery

Follow these steps in order to ship a cohesive, verified fullstack feature without cross-layer drift.

## Step 1: Scope & Business Analysis
1. Inspect existing modules, routes, models, permissions, and database schema related to the request.
2. Define before coding:
   - Acceptance criteria and user roles allowed to perform each action.
   - Data model invariants (uniqueness, non-negative amounts, valid state transitions, deletion/archiving policy).
   - Edge cases (empty/error/loading states, duplicate submission, cancellation/rollback, concurrent edits).
3. If critical business rules are ambiguous, ask the user concise clarifying questions before editing code.

## Step 2: Data Layer (PostgreSQL)
Use the `postgres-prisma-migration` skill when schema changes are needed:
1. Design tables/columns using `timestamptz`, `numeric`/minor units for money, explicit FKs, `NOT NULL`, `UNIQUE`, and `CHECK` constraints.
2. Add indexes for every foreign key and primary query filter/sort path.
3. Generate and inspect the SQL migration (Prisma `prisma/migrations/` or Supabase `supabase/migrations/`), including RLS policies when tables are exposed via Supabase.
4. Apply the migration locally and regenerate Prisma client / TypeScript database types.

## Step 3: Backend / API Layer
- **For NestJS + Prisma projects**: use the `nestjs-module-scaffold` skill (thin controller, validated DTOs, RBAC guards, response DTO mapping, `$transaction` for multi-write invariants, Swagger decorators, unit + Supertest tests).
- **For Supabase-backed projects (like `evrocomp_crm_ui`)**: keep privileged operations inside Edge Functions (`supabase/functions/`) or transactional PostgreSQL RPC functions; validate inputs, verify JWT + role claims, and mirror permissions in RLS.

## Step 4: Frontend Layer (Angular 21)
Use the `angular-feature-scaffold` skill:
1. Update shared TypeScript models and permission helpers.
2. Build/update standalone components (`OnPush`, Signals, `inject()`, `input()`/`output()`, native `@if`/`@for`/`@switch`, Reactive Forms, Angular Material).
3. Implement all UI states: loading, empty, error with retry, inline validation, confirmation for destructive actions, and success feedback.
4. Ensure keyboard navigation, visible focus states, semantic labels, and WCAG AA contrast.

## Step 5: Verification
1. Run unit tests (`npm test`) and add specs for new business logic, validators, guards, and services.
2. Use the `playwright-e2e-suite` skill to add/update E2E and `@axe-core/playwright` coverage for critical paths, negative/boundary cases, and permissions.
3. Run the production build (`npm run build`) and E2E suite (`npm run test:e2e`, or targeted spec first then full suite).
4. Summarize delivered changes, verification command results, and any remaining follow-ups or manual checks (e.g., applying migrations to staging/prod).
