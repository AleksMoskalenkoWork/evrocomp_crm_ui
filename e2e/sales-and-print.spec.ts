import { expect, test } from './fixtures/crm.fixture';

test.describe('Sales and A5 print preview', () => {
  test('enforces stock boundaries, cart controls, and discount validation', async ({
    page,
    loginPage,
    shellPage,
    salesPage,
    seedCrmData,
  }) => {
    await seedCrmData({
      products: [
        {
          id: 'p-zero',
          sku: 'OUT-001',
          name: 'Товар без залишку',
          category: 'Інше',
          price: 500,
          stock: 0,
          warranty_months: 12,
          description: 'Закінчився на складі',
        },
        {
          id: 'p-two',
          sku: 'LOW-002',
          name: 'Кабель HDMI 2m',
          category: 'Кабелі та адаптери',
          price: 300,
          stock: 2,
          warranty_months: 12,
          description: 'HDMI 2.1',
        },
      ],
      sales: [],
      services: [],
    });

    await loginPage.signIn();
    await shellPage.openSales();

    const saleDialog = await salesPage.openCreateDialog();
    await saleDialog.getByLabel('ПІБ покупця / Компанія').fill('Тестовий Клієнт');

    // Out-of-stock option is disabled.
    await saleDialog.getByRole('combobox', { name: 'Оберіть товар з каталогу' }).click();
    await expect(page.getByRole('option', { name: /Товар без залишку/ })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await page.getByRole('option', { name: /Кабель HDMI 2m/ }).click();

    // Quantity exceeding stock shows inline alert and disables Add.
    await saleDialog.getByLabel('К-сть').fill('3');
    await expect(saleDialog.getByRole('alert')).toContainText('Доступно на складі лише 2 шт.');
    await expect(saleDialog.getByRole('button', { name: 'Додати' })).toBeDisabled();

    // Add valid qty = 1, then increment to max stock (2).
    await saleDialog.getByLabel('К-сть').fill('1');
    await saleDialog.getByRole('button', { name: 'Додати' }).click();
    const decBtn = saleDialog.getByRole('button', { name: 'Зменшити кількість Кабель HDMI 2m' });
    const incBtn = saleDialog.getByRole('button', { name: 'Збільшити кількість Кабель HDMI 2m' });
    await expect(decBtn).toBeDisabled();
    await incBtn.click();
    await expect(incBtn).toBeDisabled();
    const saleTotalRow = saleDialog.getByText('До сплати:').locator('..');
    await expect(saleTotalRow).toContainText(/600 грн/);

    // Discount exceeding subtotal shows validation error and disables submit.
    await saleDialog.getByLabel('Знижка (грн)').fill('999');
    await saleDialog.getByLabel('ПІБ покупця / Компанія').click();
    await expect(saleDialog.getByText('Знижка не може перевищувати суму товарів')).toBeVisible();
    await expect(saleDialog.getByRole('button', { name: 'Оформити продаж' })).toBeDisabled();
  });

  test('allows creating a sale without customer name', async ({
    page,
    loginPage,
    shellPage,
    salesPage,
  }) => {
    await loginPage.signIn();
    await shellPage.openSales();

    const saleDialog = await salesPage.openCreateDialog();
    await salesPage.selectProductInDialog(saleDialog, /Миша Logitech M185 Wireless/);
    await saleDialog.getByRole('button', { name: 'Додати' }).click();

    const submitButton = saleDialog.getByRole('button', { name: 'Оформити продаж' });
    await expect(submitButton).toBeEnabled();
    await submitButton.click();

    const printDialog = page.getByRole('dialog');
    await expect(
      printDialog.getByRole('heading', { name: 'Друк документа (формат A5)' }),
    ).toBeVisible();
    await expect(printDialog.getByText('Клієнт', { exact: true }).locator('..')).toContainText('—');
    await printDialog.getByRole('button', { name: 'Закрити' }).click();
    await expect(printDialog).toBeHidden();

    await expect(salesPage.row(/П-2026-003/)).toBeVisible();
  });

  test('creates a sale, previews A5 receipt, deducts stock, filters, and supports archive Undo', async ({
    page,
    loginPage,
    shellPage,
    salesPage,
    catalogPage,
    archivePage,
  }) => {
    await loginPage.signIn();
    await shellPage.openSales();

    const saleDialog = await salesPage.openCreateDialog();
    await saleDialog.getByLabel('ПІБ покупця / Компанія').fill('Петренко Іван');
    await saleDialog.getByLabel('Телефон').fill('+380 67 123 45 67');
    await saleDialog.getByLabel('Знижка (грн)').fill('90');

    await salesPage.selectProductInDialog(saleDialog, /SSD Samsung 980 NVMe 1TB/);
    await saleDialog.getByLabel('К-сть').fill('2');
    await saleDialog.getByRole('button', { name: 'Додати' }).click();

    await expect(saleDialog.getByText('Сума товарів:').locator('..')).toContainText(/7[,\s]780 грн/);
    await expect(saleDialog.getByText('Знижка:').locator('..')).toContainText(/-90 грн/);
    await expect(saleDialog.getByText('До сплати:').locator('..')).toContainText(/7[,\s]690 грн/);
    await saleDialog.getByRole('button', { name: 'Оформити продаж' }).click();

    const printDialog = page.getByRole('dialog');
    await expect(
      printDialog.getByRole('heading', { name: 'Друк документа (формат A5)' }),
    ).toBeVisible();
    await expect(printDialog.getByText('Петренко Іван')).toBeVisible();
    await expect(printDialog.getByText('Сума без знижки:').locator('..')).toContainText(
      /7[,\s]780 грн/,
    );
    await expect(printDialog.getByText('Разом до сплати:').locator('..')).toContainText(
      /7[,\s]690 грн/,
    );
    await printDialog.getByRole('button', { name: 'Закрити' }).click();
    await expect(printDialog).toBeHidden();

    await expect(salesPage.row(/Петренко Іван/)).toBeVisible();

    await salesPage.updateOrderStatus('П-2026-003', 'Оплачено');
    await salesPage.filterByStatus('Оплачено');
    await expect(salesPage.row(/Петренко Іван/)).toBeVisible();
    await salesPage.filterByStatus('Нове');
    await expect(page.getByText('Активних продажів за вашим запитом не знайдено.')).toBeVisible();
    await salesPage.resetFiltersButton.click();

    // Verify cross-module stock deduction in Catalog.
    await shellPage.openCatalog();
    await expect(catalogPage.row(/SSD Samsung 980 NVMe 1TB/)).toContainText('9 шт.');

    // Archive with Undo restores previous status ('Оплачено').
    await shellPage.openSales();
    await page.getByRole('button', { name: 'Архівувати замовлення П-2026-003' }).click();
    await expect(salesPage.row(/Петренко Іван/)).toBeHidden();

    const undoButton = page.getByRole('button', { name: 'Скасувати' });
    await expect(undoButton).toBeVisible();
    await undoButton.click();
    await expect(salesPage.row(/Петренко Іван/)).toBeVisible();
    await expect(
      page.getByRole('combobox', { name: /Статус замовлення П-2026-003/ }),
    ).toContainText('Оплачено');

    // Archive again and confirm presence in Archive.
    await page.getByRole('button', { name: 'Архівувати замовлення П-2026-003' }).click();
    await expect(salesPage.row(/Петренко Іван/)).toBeHidden();

    await shellPage.openArchive();
    await expect(archivePage.row(/Петренко Іван/)).toBeVisible();
  });
});
