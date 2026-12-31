import { expect, test } from './fixtures/crm.fixture';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function formatUk(date: Date): string {
  return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`;
}

test.describe('Dashboard analytics and reporting', () => {
  test('switches between year, month, week, and today periods and renders Highcharts SVGs', async ({
    page,
    loginPage,
    shellPage,
    dashboardPage,
    seedCrmData,
  }) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const todayNoon = new Date(year, month, now.getDate(), 11, 0, 0);
    const sameMonthOtherDay = new Date(
      year,
      month,
      now.getDate() === 1 ? 2 : 1,
      12,
      0,
      0,
    );
    const otherMonthInYear = new Date(year, month === 0 ? 1 : 0, 15, 12, 0, 0);

    await seedCrmData({
      products: [
        {
          id: 'p-1',
          sku: 'SSD-1',
          name: 'SSD Samsung 980 1TB',
          category: 'Комплектуючі',
          cost_price: 2000,
          price: 3000,
          stock: 10,
          warranty_months: 36,
          description: '',
        },
      ],
      sales: [
        {
          id: 's-today',
          number: 'П-2026-101',
          created_at: todayNoon.toISOString(),
          customer_name: 'Клієнт Сьогодні',
          customer_phone: '+380 50 111 11 11',
          payment_method: 'Картка',
          status: 'Оплачено',
          discount: 0,
          total: 3000,
          notes: '',
          sale_items: [
            {
              product_id: 'p-1',
              product_name: 'SSD Samsung 980 1TB',
              sku: 'SSD-1',
              qty: 1,
              price: 3000,
              warranty_months: 36,
            },
          ],
        },
        {
          id: 's-month',
          number: 'П-2026-102',
          created_at: sameMonthOtherDay.toISOString(),
          customer_name: 'Клієнт Місяць',
          customer_phone: '+380 50 222 22 22',
          payment_method: 'Готівка',
          status: 'Виконано',
          discount: 0,
          total: 6000,
          notes: '',
          sale_items: [
            {
              product_id: 'p-1',
              product_name: 'SSD Samsung 980 1TB',
              sku: 'SSD-1',
              qty: 2,
              price: 3000,
              warranty_months: 36,
            },
          ],
        },
        {
          id: 's-year',
          number: 'П-2026-103',
          created_at: otherMonthInYear.toISOString(),
          customer_name: 'Клієнт Рік',
          customer_phone: '+380 50 333 33 33',
          payment_method: 'Безготівковий',
          status: 'Архів',
          discount: 0,
          total: 9000,
          notes: '',
          sale_items: [
            {
              product_id: 'p-1',
              product_name: 'SSD Samsung 980 1TB',
              sku: 'SSD-1',
              qty: 3,
              price: 3000,
              warranty_months: 36,
            },
          ],
        },
      ],
      services: [
        {
          id: 'r-today',
          number: 'С-2026-101',
          created_at: todayNoon.toISOString(),
          customer_name: 'Сервіс Клієнт',
          customer_phone: '+380 67 444 44 44',
          device_type: 'Ноутбук',
          device_model: 'Lenovo ThinkPad',
          serial_number: 'SN-101',
          issue_description: 'Чистка',
          estimated_cost: 1000,
          status: 'В роботі',
          technician: 'Бондар Сергій',
        },
      ],
    });

    await loginPage.signIn();
    await shellPage.openDashboard();

    // Default period is month: s-today (3000) + s-month (6000) + r-today (1000) = 10 000 грн
    await dashboardPage.waitForCharts(5);
    await expect(dashboardPage.kpiCard('Загальна виручка')).toContainText(/10[\s,\u00a0]000 грн/);
    await expect(dashboardPage.kpiCard('Орієнтовний прибуток')).toContainText(/3[\s,\u00a0]000 грн/);

    // Year adds s-year (9000) => 19 000 грн
    await dashboardPage.yearToggle.click();
    await expect(dashboardPage.kpiCard('Загальна виручка')).toContainText(/19[\s,\u00a0]000 грн/);
    await expect(page.getByText('По місяцях').first()).toBeVisible();

    // Today shows s-today (3000) + r-today (1000) => 4 000 грн
    await dashboardPage.todayToggle.click();
    await expect(dashboardPage.kpiCard('Загальна виручка')).toContainText(/4[\s,\u00a0]000 грн/);
    await expect(page.getByText('Погодинно').first()).toBeVisible();

    // Week always includes today (at least 4 000 грн) and uses daily granularity
    await dashboardPage.weekToggle.click();
    await expect(page.getByText('По днях').first()).toBeVisible();
    await expect(page.getByRole('cell', { name: /П-2026-101/ })).toBeVisible();
  });

  test('filters by selected day and custom date range including empty state', async ({
    page,
    loginPage,
    shellPage,
    dashboardPage,
    seedCrmData,
  }) => {
    const prevYear = new Date().getFullYear() - 1;
    const historicalDay = new Date(prevYear, 5, 15, 13, 0, 0);
    const emptyDay = new Date(prevYear, 5, 20);
    const rangeStart = new Date(prevYear, 5, 14);
    const rangeEnd = new Date(prevYear, 5, 16);

    await seedCrmData({
      sales: [
        {
          id: 's-hist',
          number: 'П-HIST-001',
          created_at: historicalDay.toISOString(),
          customer_name: 'Історичний Покупець',
          customer_phone: '+380 50 777 77 77',
          payment_method: 'Картка',
          status: 'Архів',
          discount: 0,
          total: 5500,
          notes: '',
          sale_items: [
            {
              product_id: 'p-1',
              product_name: 'Монітор IPS',
              sku: 'MON-1',
              qty: 1,
              price: 5500,
              warranty_months: 24,
            },
          ],
        },
      ],
      services: [],
    });

    await loginPage.signIn();
    await shellPage.openDashboard();

    // Selected day matching historical order
    await dashboardPage.dayToggle.click();
    await dashboardPage.dayInput.fill(formatUk(historicalDay));
    await dashboardPage.dayInput.press('Enter');
    await expect(dashboardPage.kpiCard('Загальна виручка')).toContainText(/5[\s,\u00a0]500 грн/);
    await expect(page.getByRole('cell', { name: /П-HIST-001/ })).toBeVisible();

    // Selected day with no data shows empty states
    await dashboardPage.dayInput.fill(formatUk(emptyDay));
    await dashboardPage.dayInput.press('Enter');
    await expect(page.getByText('За обраний період немає даних для побудови графіка.')).toBeVisible();

    // Custom date range covering historicalDay
    await dashboardPage.rangeToggle.click();
    await dashboardPage.rangeStartInput.fill(formatUk(rangeStart));
    await dashboardPage.rangeEndInput.fill(formatUk(rangeEnd));
    await dashboardPage.rangeEndInput.press('Enter');
    await expect(dashboardPage.kpiCard('Загальна виручка')).toContainText(/5[\s,\u00a0]500 грн/);
    await dashboardPage.waitForCharts(3);
  });

  test('restricts technician dashboard view to service analytics only', async ({
    page,
    loginPage,
    shellPage,
    dashboardPage,
    seedCrmData,
  }) => {
    const todayNoon = new Date();
    todayNoon.setHours(11, 0, 0, 0);

    await seedCrmData({
      sales: [
        {
          id: 's-secret',
          number: 'П-2026-999',
          created_at: todayNoon.toISOString(),
          customer_name: 'Секретний Продаж',
          customer_phone: '+380 50 000 00 00',
          payment_method: 'Картка',
          status: 'Оплачено',
          discount: 0,
          total: 25000,
          notes: '',
          sale_items: [],
        },
      ],
      services: [
        {
          id: 'r-tech',
          number: 'С-2026-999',
          created_at: todayNoon.toISOString(),
          customer_name: 'Клієнт Сервісу',
          customer_phone: '+380 67 555 55 55',
          device_type: 'Ноутбук',
          device_model: 'Dell Latitude',
          serial_number: 'DL-999',
          issue_description: 'Діагностика',
          estimated_cost: 1200,
          status: 'В роботі',
          technician: 'Бондар Сергій',
        },
      ],
      users: [
        {
          id: 'u-tech',
          email: 'tech@evrocomp.ua',
          password: 'secret123',
          first_name: 'Сергій',
          last_name: 'Бондар',
          role: 'technician',
          is_active: true,
        },
      ],
    });

    await loginPage.signIn('tech@evrocomp.ua', 'secret123');
    await shellPage.openDashboard();

    await dashboardPage.waitForCharts(3);
    await expect(page.getByRole('heading', { name: 'Сервіс за типами пристроїв' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Навантаження майстрів' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Структура оплат (продажі)' })).toBeHidden();
    await expect(page.getByRole('heading', { name: 'Топ товарів за виручкою' })).toBeHidden();
    await expect(page.getByText('Орієнтовний прибуток (продажі)')).toBeHidden();
    await expect(page.getByText('Загальна виручка')).toBeHidden();
    await expect(page.getByRole('cell', { name: /С-2026-999/ })).toBeVisible();
  });
});
