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

  test('requires valid email and password and rejects wrong credentials', async ({
    page,
    loginPage,
  }) => {
    await loginPage.goto();
    await expect(loginPage.submitButton).toBeDisabled();

    await loginPage.emailInput.fill('not-an-email');
    await loginPage.passwordInput.fill('123');
    await loginPage.emailInput.click();
    await expect(page.getByText('Некоректний формат email')).toBeVisible();
    await expect(page.getByText('Пароль має містити щонайменше 6 символів')).toBeVisible();
    await expect(loginPage.submitButton).toBeDisabled();

    await loginPage.togglePasswordButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'text');
    await loginPage.togglePasswordButton.click();
    await expect(loginPage.passwordInput).toHaveAttribute('type', 'password');

    await loginPage.emailInput.fill('admin@evrocomp.ua');
    await loginPage.passwordInput.fill('wrongpass');
    await loginPage.submitButton.click();
    await expect(page.getByRole('alert')).toContainText('Невірний email або пароль.');
  });

  test('persists authenticated session across reload and displays user name', async ({
    page,
    loginPage,
    catalogPage,
  }) => {
    await loginPage.signIn();
    await expect(page.getByText('Єврокомп Адміністратор')).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/crm\/catalog$/);
    await expect(catalogPage.heading).toBeVisible();
    await expect(page.getByText('Єврокомп Адміністратор')).toBeVisible();
  });

  test('navigates across all CRM modules, displays counts, and blocks access after logout', async ({
    page,
    loginPage,
    shellPage,
  }) => {
    await loginPage.signIn();

    await expect(shellPage.dashboardLink).toBeVisible();
    await expect(shellPage.catalogLink).toBeVisible();
    await expect(shellPage.catalogLink).toContainText('6');
    await expect(shellPage.salesLink).toContainText('1');
    await expect(shellPage.serviceLink).toContainText('1');
    await expect(shellPage.archiveLink).toContainText('2');
    await expect(shellPage.adminLink).toBeVisible();

    await shellPage.openDashboard();
    await shellPage.openSales();
    await shellPage.openService();
    await shellPage.openArchive();
    await shellPage.openAdmin();
    await shellPage.openAccount();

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

  test('keeps sidebar fixed to full viewport height while dashboard content scrolls', async ({
    page,
    loginPage,
    shellPage,
    dashboardPage,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await loginPage.signIn();
    await shellPage.openDashboard();
    await dashboardPage.waitForCharts(5);

    const sidebar = page.locator('mat-sidenav.sidebar');
    const brand = page.locator('.sidebar-brand');
    const content = page.locator('mat-sidenav-content.crm-content');

    const initialSidebarBox = await sidebar.boundingBox();
    expect(initialSidebarBox).not.toBeNull();
    expect(Math.abs(initialSidebarBox!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(initialSidebarBox!.height - 720)).toBeLessThanOrEqual(1);

    const scrollMetrics = await content.evaluate((el) => {
      el.scrollTop = 500;
      return {
        scrollTop: el.scrollTop,
        windowScrollY: window.scrollY,
      };
    });
    expect(scrollMetrics.scrollTop).toBeGreaterThan(0);
    expect(scrollMetrics.windowScrollY).toBe(0);

    const scrolledSidebarBox = await sidebar.boundingBox();
    const brandBox = await brand.boundingBox();
    const logoutBox = await shellPage.logoutButton.boundingBox();
    expect(scrolledSidebarBox).not.toBeNull();
    expect(Math.abs(scrolledSidebarBox!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(scrolledSidebarBox!.height - 720)).toBeLessThanOrEqual(1);
    expect(brandBox).not.toBeNull();
    expect(brandBox!.y).toBeGreaterThanOrEqual(0);
    expect(brandBox!.y + brandBox!.height).toBeLessThanOrEqual(720);
    expect(logoutBox).not.toBeNull();
    expect(logoutBox!.y).toBeGreaterThanOrEqual(0);
    expect(logoutBox!.y + logoutBox!.height).toBeLessThanOrEqual(720);

    await shellPage.openCatalog();
    const catalogScrollTop = await content.evaluate((el) => el.scrollTop);
    expect(catalogScrollTop).toBe(0);
  });
});
