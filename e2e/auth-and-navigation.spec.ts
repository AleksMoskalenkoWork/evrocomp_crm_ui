import { expect, test } from './fixtures/crm.fixture';

test.describe('Authentication and navigation', () => {
  test('redirects unauthenticated access to protected CRM routes back to login', async ({
    page,
    loginPage,
  }) => {
    await page.goto('/crm/catalog');
    await expect(page).toHaveURL(/\/$/);
    await expect(loginPage.submitButton).toBeVisible();
  });

  test('toggles password visibility and supports default username sign-in', async ({
    page,
    loginPage,
  }) => {
    await loginPage.goto();
    await loginPage.passwordInput.fill('secret123');
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');

    await loginPage.togglePasswordButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'text');

    await loginPage.togglePasswordButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');

    await loginPage.submitButton.click();
    await expect(page).toHaveURL(/\/crm\/catalog$/);
    await expect(page.getByText('Адміністратор')).toBeVisible();
  });

  test('persists authenticated session across reload and displays username', async ({
    page,
    loginPage,
    catalogPage,
  }) => {
    await loginPage.signIn('Олександр');
    await expect(page.getByText('Олександр')).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/crm\/catalog$/);
    await expect(catalogPage.heading).toBeVisible();
    await expect(page.getByText('Олександр')).toBeVisible();
  });

  test('navigates across all CRM modules, displays counts, and blocks access after logout', async ({
    page,
    loginPage,
    shellPage,
  }) => {
    await loginPage.signIn();

    await expect(shellPage.catalogLink).toContainText('6');
    await expect(shellPage.salesLink).toContainText('1');
    await expect(shellPage.serviceLink).toContainText('1');
    await expect(shellPage.archiveLink).toContainText('2');

    await shellPage.openSales();
    await shellPage.openService();
    await shellPage.openArchive();

    await shellPage.logout();
    await page.goto('/crm/catalog');
    await expect(page).toHaveURL(/\/$/);
    await expect(loginPage.submitButton).toBeVisible();
  });

  test('opens responsive navigation drawer on mobile viewport', async ({
    page,
    loginPage,
    shellPage,
    salesPage,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await loginPage.signIn();

    await shellPage.mobileMenuButton.click();
    await shellPage.salesLink.click();
    await expect(page).toHaveURL(/\/crm\/sales$/);
    await expect(salesPage.heading).toBeVisible();
  });
});
