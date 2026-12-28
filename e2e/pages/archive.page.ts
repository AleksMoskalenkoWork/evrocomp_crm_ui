import { Locator, Page } from '@playwright/test';

export class ArchivePage {
  readonly heading: Locator;
  readonly searchInput: Locator;
  readonly clearSearchButton: Locator;
  readonly resetFiltersButton: Locator;
  readonly allTab: Locator;
  readonly salesTab: Locator;
  readonly serviceTab: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Архів замовлень' });
    this.searchInput = page.getByLabel('Пошук в архіві');
    this.clearSearchButton = page.getByRole('button', { name: 'Очистити пошук' });
    this.resetFiltersButton = page.getByRole('button', { name: 'Скинути фільтри' }).first();
    this.allTab = page.getByRole('tab', { name: /Усі/ });
    this.salesTab = page.getByRole('tab', { name: /Продажі/ });
    this.serviceTab = page.getByRole('tab', { name: /Сервіс/ });
  }

  row(pattern: string | RegExp): Locator {
    return this.page.getByRole('row', { name: pattern });
  }
}
