---
name: angular-feature-scaffold
description: >-
  Scaffolds or extends an Angular 21 standalone page, feature component, or singleton service with Signals, OnPush, Reactive Forms, Angular Material, lazy routing, and Vitest unit tests. Use when adding or refactoring UI features in src/app/.
---

# Angular Feature Scaffold

Use this workflow to add a new Angular 21 feature that matches repository conventions.

## Step 1: Inspect Existing Conventions
1. Read `src/app/app.routes.ts`, `src/app/core/models.ts`, and `src/app/core/permissions.ts` (when RBAC applies).
2. Inspect one neighboring feature under `src/app/pages/` to match layout structure, Material component usage, tokens, and store integration.
3. Confirm whether shared UI primitives already exist under `src/app/shared/` (e.g., `confirm-dialog.component.ts`).

## Step 2: Update Models, Permissions & Service State
1. Define strict, `readonly` domain types/unions in `src/app/core/models.ts` (or a feature-local `*.models.ts` if domain-isolated).
2. If the feature introduces a gated action or route, register the permission rule in `src/app/core/permissions.ts` rather than scattering role checks in templates.
3. Add or extend singleton services with `providedIn: 'root'` and `inject()` DI. Keep state updates pure and immutable (`.set()` / `.update()` on signals; never mutate in place).

## Step 3: Scaffold Components
1. Create standalone components without adding the `standalone` option to `@Component` (default in Angular v20+).
2. Configure `changeDetection: ChangeDetectionStrategy.OnPush`.
3. Use `input()` / `input.required()`, `output()`, `signal()`, `computed()`, and `host` object (no `@Input`, `@Output`, `@HostBinding`, `@HostListener`).
4. Prefer inline template/styles for small components; use relative `templateUrl` / `styleUrl` for larger pages.
5. Build UI with `@angular/material` components, native control flow (`@if`, `@for` with `track`, `@switch`), `class`/`style` bindings (no `ngClass`/`ngStyle`), and typed Reactive Forms.
6. Handle loading, empty, error, inline validation, destructive confirmations, and success notifications explicitly.
7. Include accessible names (`aria-label` on icon buttons, associated `<mat-label>`s) and keyboard-safe focus management for dialogs.

## Step 4: Wire Lazy Routing & Navigation
1. Register the route in `src/app/app.routes.ts` using `loadComponent` (or `loadChildren`) and apply `auth.guard.ts` / role guards as needed.
2. Add shell navigation entry in `src/app/pages/shell/` if user-facing, gated by `permissions.ts`.

## Step 5: Test & Verify
1. Add co-located Vitest unit tests (`*.spec.ts`) covering state transitions, validators, permission checks, and component edge cases.
2. Run verification commands (PowerShell-safe):
   - `npm test` (confirm new and existing unit tests pass)
   - `npm run build` (confirm strict template/TS compilation and bundle budgets pass)
3. For new routes or dialogs, follow up with the `playwright-e2e-suite` skill to verify behavior and `@axe-core/playwright` compliance.
