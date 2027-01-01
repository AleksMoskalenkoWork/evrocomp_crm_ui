import { Locator, Page } from '@playwright/test';

export class AccountPage {
  readonly heading: Locator;
  readonly lastNameInput: Locator;
  readonly firstNameInput: Locator;
  readonly saveProfileButton: Locator;
  readonly currentPasswordInput: Locator;
  readonly newPasswordInput: Locator;
  readonly confirmPasswordInput: Locator;
  readonly changePasswordButton: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Керування акаунтом' });
    this.lastNameInput = page.getByLabel('Прізвище');
    this.firstNameInput = page.getByLabel('Імʼя');
    this.saveProfileButton = page.getByRole('button', { name: 'Зберегти зміни' });
    this.currentPasswordInput = page.getByLabel('Поточний пароль', { exact: true });
    this.newPasswordInput = page.getByLabel('Новий пароль', { exact: true });
    this.confirmPasswordInput = page.getByLabel('Підтвердження нового пароля', { exact: true });
    this.changePasswordButton = page.getByRole('button', { name: 'Змінити пароль' });
  }
}
