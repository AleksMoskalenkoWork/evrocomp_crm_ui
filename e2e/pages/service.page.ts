import { Locator, Page, expect } from '@playwright/test';

export class ServicePage {
  readonly heading: Locator;
  readonly createButton: Locator;
  readonly searchInput: Locator;
  readonly clearSearchButton: Locator;
  readonly statusFilter: Locator;
  readonly resetFiltersButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Сервіс' });
    this.createButton = page.getByRole('button', { name: 'Прийняти в ремонт' }).first();
    this.searchInput = page.getByLabel('Пошук заявок');
    this.clearSearchButton = page.getByRole('button', { name: 'Очистити пошук' });
    this.statusFilter = page.getByRole('combobox', { name: 'Статус', exact: true });
    this.resetFiltersButton = page.getByRole('button', { name: 'Скинути фільтри' }).first();
  }

  row(pattern: string | RegExp): Locator {
    return this.page.getByRole('row', { name: pattern });
  }

  async openCreateDialog(): Promise<Locator> {
    await this.createButton.click();
    const dialog = this.page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Прийом пристрою в сервіс' })).toBeVisible();
    return dialog;
  }

  async filterByStatus(status: string): Promise<void> {
    await this.statusFilter.click();
    await this.page.getByRole('option', { name: status }).click();
  }
}
