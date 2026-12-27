import { expect, test } from '@playwright/test';
import { loginToCrm } from './helpers/crm';

test.describe('Authentication and navigation', () => {
  test('redirects unauthenticated access to protected CRM routes back to login', async ({
    page,
  }) => {
    await page.goto('/crm/catalog');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: 'Вхід' })).toBeVisible();
  });

  test('persists authenticated session across reload and displays username', async ({ page }) => {
    await loginToCrm(page, 'Олександр');
    await expect(page.getByText('Олександр')).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/crm\/catalog$/);
    await expect(page.getByRole('heading', { name: 'Каталог товарів' })).toBeVisible();
    await expect(page.getByText('Олександр')).toBeVisible();
  });

  test('navigates across all CRM modules and blocks access after logout', async ({ page }) => {
    await loginToCrm(page);

    await page.getByRole('link', { name: /Продажі/ }).click();
    await expect(page).toHaveURL(/\/crm\/sales$/);
    await expect(page.getByRole('heading', { name: 'Продажі' })).toBeVisible();

    await page.getByRole('link', { name: /Сервіс/ }).click();
    await expect(page).toHaveURL(/\/crm\/service$/);
    await expect(page.getByRole('heading', { name: 'Сервіс' })).toBeVisible();

    await page.getByRole('link', { name: /Архів замовлень/ }).click();
    await expect(page).toHaveURL(/\/crm\/archive$/);
    await expect(page.getByRole('heading', { name: 'Архів замовлень' })).toBeVisible();

    await page.getByRole('button', { name: 'Вийти' }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/crm/catalog');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('button', { name: 'Вхід' })).toBeVisible();
  });

  test('opens responsive navigation drawer on mobile viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginToCrm(page);

    await page.getByRole('button', { name: 'Відкрити меню навігації' }).click();
    await page.getByRole('link', { name: /Продажі/ }).click();
    await expect(page).toHaveURL(/\/crm\/sales$/);
    await expect(page.getByRole('heading', { name: 'Продажі' })).toBeVisible();
  });
});
