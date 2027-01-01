---
name: playwright-e2e-suite
description: >-
  Designs, implements, runs, and debugs Playwright E2E and @axe-core/playwright accessibility tests using Page Object Models, fixtures, deterministic mocks, and resilient locators. Use when adding or fixing automated browser tests under e2e/.
---

# Playwright E2E & Accessibility Suite

Follow this workflow to write reliable, fast, deterministic browser tests.

## Step 1: Build a Focused Test Matrix
Before writing code, list scenarios covering:
- **Critical happy path** (end-to-end user journey and cross-module state updates)
- **Boundary & negative cases** (empty states, invalid inputs, zero/max values, duplicate submits, error responses)
- **Permissions / roles** (authorized vs. forbidden actions and route redirects)
- **Accessibility** (`@axe-core/playwright` WCAG AA scan on primary views and open dialogs)

Align with `docs/qa-test-cases.md` when testing existing CRM modules.

## Step 2: Inspect Fixtures & Page Objects
1. Read `playwright.config.ts` and `e2e/fixtures/crm.fixture.ts`.
2. Reuse existing Page Object Models in `e2e/pages/*.page.ts` and mock controllers/builders in `e2e/helpers/test-data.ts`.
3. Add a new POM under `e2e/pages/` (and register it in `e2e/fixtures/`) only when introducing a new page or major dialog workflow.

## Step 3: Implement Spec & POM Cleanly
1. Put navigation, locators, and reusable user actions inside the POM; keep test assertions in `*.spec.ts` (except brief load-readiness assertions if helpful).
2. Use user-facing locators (`getByRole`, `getByLabel`, `getByPlaceholder`, `getByText`)—avoid `.mat-mdc-*` CSS selectors or XPath.
3. Seed isolated, deterministic data per test via fixture/mock reset—never rely on another test's mutations.
4. Use web-first auto-retrying assertions (`await expect(locator).toBeVisible()`, `toHaveText()`, `toHaveURL()`). Never use `page.waitForTimeout()`.
5. Call `await checkA11y()` on key states and dialogs.

## Step 4: Run & Debug
1. Run the targeted spec first:
   `npx playwright test e2e/<spec-name>.spec.ts`
2. If a test fails:
   - Inspect console/network errors, `test-results/`, and the HTML report (`npx playwright show-report`).
   - Run with `--trace on` or `--headed` if timing or layout is unclear.
   - Fix the root cause (locator, mock mismatch, or real app bug)—do not add sleeps or weaken assertions.
3. Run the full suite (`npm run test:e2e`) when changes affect shared fixtures, routing, shell, or cross-module flows.
