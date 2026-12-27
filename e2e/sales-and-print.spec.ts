import { expect, test } from '@playwright/test';
import { loginToCrm } from './helpers/crm';

test.describe('Sales and A5 print preview', () => {
  test('creates a sale, previews A5 receipt, deducts stock, updates status, and archives order', async ({
    page,
  }) => {
    await loginToCrm(page);

    await page.getByRole('link', { name: /Продажі/ }).click();
    await expect(page.getByRole('heading', { name: 'Продажі' })).toBeVisible();

    await page.getByRole('button', { name: 'Новий продаж' }).click();
    const saleDialog = page.getByRole('dialog');
    await expect(saleDialog.getByRole('heading', { name: 'Нове замовлення (Продаж)' })).toBeVisible();

    await saleDialog.getByLabel('ПІБ покупця / Компанія').fill('Петренко Іван');
    await saleDialog.getByLabel('Телефон').fill('+380 67 123 45 67');
    await saleDialog.getByLabel('Знижка (грн)').fill('90');

    await saleDialog.getByRole('combobox', { name: 'Оберіть товар з каталогу' }).click();
    await page.getByRole('option', { name: /SSD Samsung 980 NVMe 1TB/ }).click();
    await saleDialog.getByLabel('К-сть').fill('2');
    await saleDialog.getByRole('button', { name: 'Додати' }).click();

    await expect(saleDialog.getByText(/До сплати: 7[,\s]690 грн/)).toBeVisible();
    await saleDialog.getByRole('button', { name: 'Оформити продаж' }).click();

    const printDialog = page.getByRole('dialog');
    await expect(
      printDialog.getByRole('heading', { name: 'Друк документа (формат A5)' }),
    ).toBeVisible();
    await expect(printDialog.getByText('Петренко Іван')).toBeVisible();
    await expect(printDialog.getByText(/7[,\s]690 грн/)).toBeVisible();
    await printDialog.getByRole('button', { name: 'Закрити' }).click();
    await expect(printDialog).toBeHidden();

    const row = page.getByRole('row', { name: /Петренко Іван/ });
    await expect(row).toBeVisible();

    await page.getByRole('combobox', { name: /Статус замовлення П-2026-003/ }).click();
    await page.getByRole('option', { name: 'Оплачено' }).click();
    await expect(page.getByRole('combobox', { name: /Статус замовлення П-2026-003/ })).toContainText(
      'Оплачено',
    );

    await page.getByRole('link', { name: /Каталог товарів/ }).click();
    const ssdRow = page.getByRole('row', { name: /SSD Samsung 980 NVMe 1TB/ });
    await expect(ssdRow).toContainText('9 шт.');

    await page.getByRole('link', { name: /Продажі/ }).click();
    await page.getByRole('button', { name: 'Архівувати замовлення П-2026-003' }).click();
    await expect(page.getByRole('row', { name: /Петренко Іван/ })).toBeHidden();

    await page.getByRole('link', { name: /Архів замовлень/ }).click();
    await expect(page.getByRole('row', { name: /Петренко Іван/ })).toBeVisible();
  });
});
