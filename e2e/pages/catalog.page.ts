import { Locator, Page, expect } from '@playwright/test';

export interface ProductFormInput {
  readonly name?: string;
  readonly sku?: string;
  readonly category?: string;
  readonly costPrice?: string;
  readonly price?: string;
  readonly stock?: string;
  readonly warrantyMonths?: string;
  readonly description?: string;
}

export class CatalogPage {
  readonly heading: Locator;
  readonly addButton: Locator;
  readonly searchInput: Locator;
  readonly clearSearchButton: Locator;
  readonly categoryFilter: Locator;
  readonly resetFiltersButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Каталог товарів' });
    this.addButton = page.getByRole('button', { name: 'Додати товар' }).first();
    this.searchInput = page.getByLabel('Пошук товарів');
    this.clearSearchButton = page.getByRole('button', { name: 'Очистити пошук' });
    this.categoryFilter = page.getByRole('combobox', { name: 'Категорія' });
    this.resetFiltersButton = page.getByRole('button', { name: 'Скинути фільтри' }).first();
  }

  row(pattern: string | RegExp): Locator {
    return this.page.getByRole('row', { name: pattern });
  }

  async filterByCategory(category: string): Promise<void> {
    await this.categoryFilter.click();
    await this.page.getByRole('option', { name: category }).click();
  }

  async openCreateDialog(): Promise<Locator> {
    await this.addButton.click();
    const dialog = this.page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Новий товар' })).toBeVisible();
    return dialog;
  }

  generateSkuButton(dialog: Locator): Locator {
    return dialog.getByRole('button', { name: 'Згенерувати артикул' });
  }

  async fillProductDialog(dialog: Locator, input: ProductFormInput): Promise<void> {
    if (input.name !== undefined) {
      await dialog.getByLabel('Назва товару').fill(input.name);
    }
    if (input.sku !== undefined) {
      await dialog.getByLabel('Артикул (SKU)').fill(input.sku);
    }
    if (input.category) {
      await dialog.getByRole('combobox', { name: 'Категорія' }).click();
      await this.page.getByRole('option', { name: input.category }).click();
    }
    if (input.costPrice !== undefined) {
      await dialog.getByLabel('Вхідна ціна (грн)').fill(input.costPrice);
    }
    if (input.price !== undefined) {
      await dialog.getByLabel('Ціна продажу (грн)').fill(input.price);
    }
    if (input.stock !== undefined) {
      await dialog.getByLabel('Кількість на складі').fill(input.stock);
    }
    if (input.warrantyMonths !== undefined) {
      await dialog.getByLabel('Гарантія (міс.)').fill(input.warrantyMonths);
    }
    if (input.description !== undefined) {
      await dialog.getByLabel('Короткий опис / характеристики').fill(input.description);
    }
  }
}
