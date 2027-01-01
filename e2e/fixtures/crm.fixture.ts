import { test as base, expect } from '@playwright/test';
import { expectNoA11yViolations } from '../helpers/a11y';
import { MockSupabaseController, SeedCrmState, installSupabaseMock } from '../helpers/test-data';
import { AccountPage } from '../pages/account.page';
import { AdminPage } from '../pages/admin.page';
import { ArchivePage } from '../pages/archive.page';
import { CatalogPage } from '../pages/catalog.page';
import { DashboardPage } from '../pages/dashboard.page';
import { LoginPage } from '../pages/login.page';
import { SalesPage } from '../pages/sales.page';
import { ServicePage } from '../pages/service.page';
import { ShellPage } from '../pages/shell.page';

interface CrmFixtures {
  readonly mockDb: MockSupabaseController;
  readonly loginPage: LoginPage;
  readonly shellPage: ShellPage;
  readonly dashboardPage: DashboardPage;
  readonly catalogPage: CatalogPage;
  readonly salesPage: SalesPage;
  readonly servicePage: ServicePage;
  readonly archivePage: ArchivePage;
  readonly adminPage: AdminPage;
  readonly accountPage: AccountPage;
  readonly checkA11y: () => Promise<void>;
  readonly seedCrmData: (state: SeedCrmState) => Promise<void>;
}

export const test = base.extend<CrmFixtures>({
  mockDb: [
    async ({ page }, use) => {
      const controller = await installSupabaseMock(page);
      await use(controller);
    },
    { auto: true },
  ],
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  shellPage: async ({ page }, use) => {
    await use(new ShellPage(page));
  },
  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },
  catalogPage: async ({ page }, use) => {
    await use(new CatalogPage(page));
  },
  salesPage: async ({ page }, use) => {
    await use(new SalesPage(page));
  },
  servicePage: async ({ page }, use) => {
    await use(new ServicePage(page));
  },
  archivePage: async ({ page }, use) => {
    await use(new ArchivePage(page));
  },
  adminPage: async ({ page }, use) => {
    await use(new AdminPage(page));
  },
  accountPage: async ({ page }, use) => {
    await use(new AccountPage(page));
  },
  checkA11y: async ({ page }, use) => {
    await use(async () => {
      await expectNoA11yViolations(page);
    });
  },
  seedCrmData: async ({ mockDb }, use) => {
    await use(async (state: SeedCrmState) => {
      mockDb.resetData(state);
    });
  },
});

export { expect };
