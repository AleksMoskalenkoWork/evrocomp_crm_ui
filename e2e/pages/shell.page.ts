import { Locator, Page, expect } from '@playwright/test';

export class ShellPage {
  readonly dashboardLink: Locator;
  readonly catalogLink: Locator;
  readonly salesLink: Locator;
  readonly serviceLink: Locator;
  readonly archiveLink: Locator;
  readonly adminLink: Locator;
  readonly accountLink: Locator;
  readonly logoutButton: Locator;
  readonly mobileMenuButton: Locator;

  constructor(private readonly page: Page) {
    this.dashboardLink = page.getByRole('link', { name: /Дашборд/ });
    this.catalogLink = page.getByRole('link', { name: /Каталог товарів/ });
    this.salesLink = page.getByRole('link', { name: /Продажі/ });
    this.serviceLink = page.getByRole('link', { name: /Сервіс/ });
    this.archiveLink = page.getByRole('link', { name: /Архів замовлень/ });
    this.adminLink = page.getByRole('link', { name: /Панель адміністратора/ });
    this.accountLink = page.getByRole('link', { name: /Мій акаунт/ });
    this.logoutButton = page.getByRole('button', { name: 'Вийти' });
    this.mobileMenuButton = page.getByRole('button', { name: 'Відкрити меню навігації' });
  }

  async openDashboard(): Promise<void> {
    await this.dashboardLink.click();
    await expect(this.page).toHaveURL(/\/crm\/dashboard$/);
    await expect(this.page.getByRole('heading', { name: 'Дашборд' })).toBeVisible();
  }

  async openCatalog(): Promise<void> {
    await this.catalogLink.click();
    await expect(this.page).toHaveURL(/\/crm\/catalog$/);
    await expect(this.page.getByRole('heading', { name: 'Каталог товарів' })).toBeVisible();
  }

  async openSales(): Promise<void> {
    await this.salesLink.click();
    await expect(this.page).toHaveURL(/\/crm\/sales$/);
    await expect(this.page.getByRole('heading', { name: 'Продажі' })).toBeVisible();
  }

  async openService(): Promise<void> {
    await this.serviceLink.click();
    await expect(this.page).toHaveURL(/\/crm\/service$/);
    await expect(this.page.getByRole('heading', { name: 'Сервіс' })).toBeVisible();
  }

  async openArchive(): Promise<void> {
    await this.archiveLink.click();
    await expect(this.page).toHaveURL(/\/crm\/archive$/);
    await expect(this.page.getByRole('heading', { name: 'Архів замовлень' })).toBeVisible();
  }

  async openAdmin(): Promise<void> {
    await this.adminLink.click();
    await expect(this.page).toHaveURL(/\/crm\/admin$/);
    await expect(this.page.getByRole('heading', { name: 'Панель адміністратора' })).toBeVisible();
  }

  async openAccount(): Promise<void> {
    await this.accountLink.click();
    await expect(this.page).toHaveURL(/\/crm\/account$/);
    await expect(this.page.getByRole('heading', { name: 'Керування акаунтом' })).toBeVisible();
  }

  async logout(): Promise<void> {
    await this.logoutButton.click();
    await expect(this.page).toHaveURL(/\/$/);
  }
}
