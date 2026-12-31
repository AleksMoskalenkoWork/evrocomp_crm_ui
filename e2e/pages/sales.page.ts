import { Locator, Page, expect } from '@playwright/test';

export class SalesPage {
  readonly heading: Locator;
  readonly newSaleButton: Locator;
  readonly searchInput: Locator;
  readonly clearSearchButton: Locator;
  readonly statusFilter: Locator;
  readonly resetFiltersButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Продажі' });
    this.newSaleButton = page.getByRole('button', { name: 'Новий продаж' }).first();
    this.searchInput = page.getByLabel('Пошук продажів');
    this.clearSearchButton = page.getByRole('button', { name: 'Очистити пошук' });
    this.statusFilter = page.getByRole('combobox', { name: 'Статус', exact: true });
    this.resetFiltersButton = page.getByRole('button', { name: 'Скинути фільтри' }).first();
  }

  row(pattern: string | RegExp): Locator {
    return this.page.getByRole('row', { name: pattern });
  }

  async openCreateDialog(): Promise<Locator> {
    await this.newSaleButton.click();
    const dialog = this.page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Нове замовлення (Продаж)' })).toBeVisible();
    return dialog;
  }

  async selectProductInDialog(dialog: Locator, namePattern: string | RegExp): Promise<void> {
    await dialog.getByRole('combobox', { name: 'Оберіть товар з каталогу' }).click();
    await this.page.getByRole('option', { name: namePattern }).click();
  }

  async searchAndSelectProductInDialog(
    dialog: Locator,
    query: string,
    namePattern: string | RegExp,
  ): Promise<void> {
    const combobox = dialog.getByRole('combobox', { name: 'Оберіть товар з каталогу' });
    await combobox.fill(query);
    await this.page.getByRole('option', { name: namePattern }).click();
  }

  async filterByStatus(status: string): Promise<void> {
    await this.statusFilter.click();
    await this.page.getByRole('option', { name: status }).click();
  }

  async updateOrderStatus(orderNumber: string, status: string): Promise<void> {
    const combobox = this.page.getByRole('combobox', {
      name: new RegExp(`Статус замовлення ${orderNumber}`),
    });
    await combobox.click();
    await this.page.getByRole('option', { name: status }).click();
    await expect(combobox).toContainText(status);
  }
}
