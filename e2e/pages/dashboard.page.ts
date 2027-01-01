import { Locator, Page, expect } from '@playwright/test';

export class DashboardPage {
  readonly heading: Locator;
  readonly refreshButton: Locator;
  readonly periodToggleGroup: Locator;
  readonly todayToggle: Locator;
  readonly weekToggle: Locator;
  readonly monthToggle: Locator;
  readonly yearToggle: Locator;
  readonly dayToggle: Locator;
  readonly rangeToggle: Locator;
  readonly dayInput: Locator;
  readonly rangeStartInput: Locator;
  readonly rangeEndInput: Locator;
  readonly charts: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Дашборд' });
    this.refreshButton = page.getByRole('button', { name: 'Оновити' });
    this.periodToggleGroup = page.getByRole('radiogroup', { name: 'Період звіту' });
    this.todayToggle = this.periodToggleGroup.getByRole('radio', { name: 'Сьогодні', exact: true });
    this.weekToggle = this.periodToggleGroup.getByRole('radio', { name: 'Тиждень', exact: true });
    this.monthToggle = this.periodToggleGroup.getByRole('radio', { name: 'Місяць', exact: true });
    this.yearToggle = this.periodToggleGroup.getByRole('radio', { name: 'Рік', exact: true });
    this.dayToggle = this.periodToggleGroup.getByRole('radio', {
      name: 'Обраний день',
      exact: true,
    });
    this.rangeToggle = this.periodToggleGroup.getByRole('radio', {
      name: 'Обраний період',
      exact: true,
    });
    this.dayInput = page.getByLabel('Оберіть день');
    this.rangeStartInput = page.getByPlaceholder('Початок');
    this.rangeEndInput = page.getByPlaceholder('Кінець');
    this.charts = page.locator('svg.highcharts-root');
  }

  async waitForCharts(minCount = 1): Promise<void> {
    await expect(this.charts.first()).toBeVisible();
    await expect.poll(async () => this.charts.count()).toBeGreaterThanOrEqual(minCount);
  }

  kpiCard(label: string): Locator {
    return this.page.locator('mat-card').filter({ hasText: label }).first();
  }
}
