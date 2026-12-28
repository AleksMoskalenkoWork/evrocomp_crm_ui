import { test as base, expect } from '@playwright/test';
import { expectNoA11yViolations } from '../helpers/a11y';
import { SeedCrmState, seedCrmState } from '../helpers/test-data';
import { ArchivePage } from '../pages/archive.page';
import { CatalogPage } from '../pages/catalog.page';
import { LoginPage } from '../pages/login.page';
import { SalesPage } from '../pages/sales.page';
import { ServicePage } from '../pages/service.page';
import { ShellPage } from '../pages/shell.page';

interface CrmFixtures {
  readonly loginPage: LoginPage;
  readonly shellPage: ShellPage;
  readonly catalogPage: CatalogPage;
  readonly salesPage: SalesPage;
  readonly servicePage: ServicePage;
  readonly archivePage: ArchivePage;
  readonly checkA11y: () => Promise<void>;
  readonly seedCrmData: (state: SeedCrmState) => Promise<void>;
}

export const test = base.extend<CrmFixtures>({
  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },
  shellPage: async ({ page }, use) => {
    await use(new ShellPage(page));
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
  checkA11y: async ({ page }, use) => {
    await use(async () => {
      await expectNoA11yViolations(page);
    });
  },
  seedCrmData: async ({ page }, use) => {
    await use(async (state: SeedCrmState) => {
      await seedCrmState(page, state);
    });
  },
});

export { expect };
