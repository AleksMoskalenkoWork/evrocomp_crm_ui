import AxeBuilder from '@axe-core/playwright';
import { Page, expect } from '@playwright/test';

export async function loginToCrm(page: Page, username?: string): Promise<void> {
  await page.goto('/');
  if (username !== undefined) {
    await page.getByLabel('Логін').fill(username);
  }
  await page.getByRole('button', { name: 'Вхід' }).click();
  await expect(page).toHaveURL(/\/crm\/catalog$/);
  await expect(page.getByRole('heading', { name: 'Каталог товарів' })).toBeVisible();
}

export async function expectNoA11yViolations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const finiteAnimations = document.getAnimations().filter((animation) => {
      const timing = animation.effect?.getComputedTiming();
      return timing !== undefined && Number.isFinite(timing.iterations);
    });
    await Promise.all(finiteAnimations.map((animation) => animation.finished.catch(() => undefined)));
  });

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const summary = results.violations
    .map((violation) => {
      const targets = violation.nodes
        .map((node) => node.target.join(' '))
        .join('; ');
      return `${violation.id} (${violation.impact ?? 'unknown'}): ${violation.help} [${targets}]`;
    })
    .join('\n');

  expect(results.violations, summary || 'Expected no WCAG AA accessibility violations').toEqual(
    [],
  );
}
