import { expect, test } from './fixtures/crm.fixture';
import { formatOrderNumber } from './helpers/test-data';

test.describe('WCAG AA accessibility checks', () => {
  test('login page passes AXE WCAG AA checks', async ({ loginPage, checkA11y }) => {
    await loginPage.goto();
    await checkA11y();
  });

  test('catalog page, product dialog, and delete confirm dialog pass AXE WCAG AA checks', async ({
    page,
    loginPage,
    catalogPage,
    checkA11y,
  }) => {
    await loginPage.signIn();
    await checkA11y();

    const dialog = await catalogPage.openCreateDialog();
    await expect(dialog).toBeVisible();
    await checkA11y();
    await dialog.getByRole('button', { name: 'Скасувати' }).click();

    await page.getByRole('button', { name: 'Видалити SSD Samsung 980 NVMe 1TB' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await checkA11y();
  });

  test('sales page, sale dialog, and A5 print dialog pass AXE WCAG AA checks', async ({
    page,
    loginPage,
    shellPage,
    salesPage,
    checkA11y,
  }) => {
    await loginPage.signIn();
    await shellPage.openSales();
    await checkA11y();

    const saleDialog = await salesPage.openCreateDialog();
    await expect(saleDialog).toBeVisible();
    await checkA11y();

    await saleDialog.getByRole('combobox', { name: 'Оберіть товар з каталогу' }).click();
    await expect(page.getByRole('option').first()).toBeVisible();
    await checkA11y();
    await page.keyboard.press('Escape');

    await saleDialog.getByRole('button', { name: 'Скасувати' }).click();
    await page.getByRole('button', { name: `Друк чеку ${formatOrderNumber('П', 1)}` }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await checkA11y();
  });

  test('service page, service dialog, and A5 print dialog pass AXE WCAG AA checks', async ({
    page,
    loginPage,
    shellPage,
    servicePage,
    checkA11y,
  }) => {
    await loginPage.signIn();
    await shellPage.openService();
    await checkA11y();

    const dialog = await servicePage.openCreateDialog();
    await expect(dialog).toBeVisible();
    await checkA11y();

    await dialog.getByRole('button', { name: 'Скасувати' }).click();
    await page.getByRole('button', { name: `Друк квитанції ${formatOrderNumber('С', 1)}` }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await checkA11y();
  });

  test('archive, admin panel, staff dialog, and account page pass AXE WCAG AA checks', async ({
    loginPage,
    shellPage,
    adminPage,
    accountPage,
    checkA11y,
  }) => {
    await loginPage.signIn();

    await shellPage.openArchive();
    await checkA11y();

    await shellPage.openAdmin();
    await checkA11y();

    const staffDialog = await adminPage.openCreateDialog();
    await checkA11y();
    await staffDialog.getByRole('button', { name: 'Скасувати' }).click();

    await shellPage.openAccount();
    await expect(accountPage.heading).toBeVisible();
    await checkA11y();
  });

  test('dashboard page passes AXE WCAG AA checks on desktop and mobile', async ({
    page,
    loginPage,
    shellPage,
    dashboardPage,
    checkA11y,
  }) => {
    await loginPage.signIn();
    await shellPage.openDashboard();
    await dashboardPage.waitForCharts(5);
    await checkA11y();

    await dashboardPage.yearToggle.click();
    await dashboardPage.waitForCharts(5);
    await checkA11y();

    await page.setViewportSize({ width: 390, height: 844 });
    await dashboardPage.waitForCharts(5);
    await checkA11y();
  });

  test('mobile viewport passes AXE WCAG AA checks', async ({ page, loginPage, checkA11y }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginPage.signIn();
    await checkA11y();
  });
});
