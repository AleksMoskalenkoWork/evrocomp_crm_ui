import { Locator, Page, expect } from '@playwright/test';

export interface StaffFormInput {
  readonly email?: string;
  readonly password?: string;
  readonly lastName?: string;
  readonly firstName?: string;
  readonly role?: string;
}

export class AdminPage {
  readonly heading: Locator;
  readonly addStaffButton: Locator;
  readonly searchInput: Locator;
  readonly clearSearchButton: Locator;
  readonly resetSearchButton: Locator;
  readonly errorBanner: Locator;
  readonly retryButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Панель адміністратора' });
    this.addStaffButton = page.getByRole('button', { name: 'Додати співробітника' });
    this.searchInput = page.getByLabel('Пошук співробітників');
    this.clearSearchButton = page.getByRole('button', { name: 'Очистити пошук' });
    this.resetSearchButton = page.getByRole('button', { name: 'Скинути пошук' }).first();
    this.errorBanner = page.getByRole('alert');
    this.retryButton = page.getByRole('button', { name: 'Спробувати ще раз' });
  }

  row(pattern: string | RegExp): Locator {
    return this.page.getByRole('row', { name: pattern });
  }

  async openCreateDialog(): Promise<Locator> {
    await this.addStaffButton.click();
    const dialog = this.page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Новий співробітник' })).toBeVisible();
    return dialog;
  }

  async fillStaffDialog(dialog: Locator, input: StaffFormInput): Promise<void> {
    if (input.email !== undefined) {
      await dialog.getByLabel('Email').fill(input.email);
    }
    if (input.password !== undefined) {
      await dialog.getByLabel('Пароль', { exact: true }).fill(input.password);
    }
    if (input.lastName !== undefined) {
      await dialog.getByLabel('Прізвище').fill(input.lastName);
    }
    if (input.firstName !== undefined) {
      await dialog.getByLabel('Імʼя').fill(input.firstName);
    }
    if (input.role) {
      await dialog.getByRole('combobox', { name: 'Роль' }).click();
      await this.page.getByRole('option', { name: input.role }).click();
    }
  }
}
