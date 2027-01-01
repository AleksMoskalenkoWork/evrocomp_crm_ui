import { Locator, Page, expect } from '@playwright/test';

export class LoginPage {
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly togglePasswordButton: Locator;
  readonly submitButton: Locator;

  constructor(private readonly page: Page) {
    this.emailInput = page.getByLabel('Email');
    this.passwordInput = page.getByLabel('Пароль', { exact: true });
    this.togglePasswordButton = page.getByRole('button', {
      name: /Показати пароль|Приховати пароль/,
    });
    this.submitButton = page.getByRole('button', { name: 'Вхід' });
  }

  async goto(): Promise<void> {
    await this.page.goto('/');
    await expect(this.submitButton).toBeVisible();
  }

  async signIn(email = 'admin@evrocomp.ua', password = '111111'): Promise<void> {
    await this.goto();
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
    await expect(this.page).toHaveURL(
      /\/crm\/(dashboard|catalog|sales|service|archive|admin|account)$/,
    );
  }
}
