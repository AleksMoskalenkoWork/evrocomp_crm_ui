import { Locator, Page, expect } from '@playwright/test';

export class LoginPage {
  readonly loginInput: Locator;
  readonly passwordInput: Locator;
  readonly togglePasswordButton: Locator;
  readonly submitButton: Locator;

  constructor(private readonly page: Page) {
    this.loginInput = page.getByLabel('Логін');
    this.passwordInput = page.getByLabel('Пароль', { exact: true });
    this.togglePasswordButton = page.getByRole('button', { name: /Показати пароль|Приховати пароль/ });
    this.submitButton = page.getByRole('button', { name: 'Вхід' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await expect(this.submitButton).toBeVisible();
  }

  async signIn(username?: string, password?: string): Promise<void> {
    await this.goto();
    if (username !== undefined) {
      await this.loginInput.fill(username);
    }
    if (password !== undefined) {
      await this.passwordInput.fill(password);
    }
    await this.submitButton.click();
    await expect(this.page).toHaveURL(/\/crm\/catalog$/);
    await expect(this.page.getByRole('heading', { name: 'Каталог товарів' })).toBeVisible();
  }
}
