import { expect, test } from '@playwright/test';
import { expectNoA11yViolations, loginToCrm } from './helpers/crm';

test.describe('WCAG AA accessibility checks', () => {
  test('login page passes AXE WCAG AA checks', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('button', { name: 'Вхід' })).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('catalog page and product dialog pass AXE WCAG AA checks', async ({ page }) => {
    await loginToCrm(page);
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: 'Додати товар' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('sales page, sale dialog, and A5 print dialog pass AXE WCAG AA checks', async ({
    page,
  }) => {
    await loginToCrm(page);
    await page.getByRole('link', { name: /Продажі/ }).click();
    await expect(page.getByRole('heading', { name: 'Продажі' })).toBeVisible();
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: 'Новий продаж' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoA11yViolations(page);

    await page.getByRole('dialog').getByRole('button', { name: 'Скасувати' }).click();
    await page.getByRole('button', { name: 'Друк чеку П-2026-001' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('service page and service dialog pass AXE WCAG AA checks', async ({ page }) => {
    await loginToCrm(page);
    await page.getByRole('link', { name: /Сервіс/ }).click();
    await expect(page.getByRole('heading', { name: 'Сервіс' })).toBeVisible();
    await expectNoA11yViolations(page);

    await page.getByRole('button', { name: 'Прийняти в ремонт' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expectNoA11yViolations(page);
  });

  test('archive page passes AXE WCAG AA checks', async ({ page }) => {
    await loginToCrm(page);
    await page.getByRole('link', { name: /Архів замовлень/ }).click();
    await expect(page.getByRole('heading', { name: 'Архів замовлень' })).toBeVisible();
    await expectNoA11yViolations(page);
  });
});
