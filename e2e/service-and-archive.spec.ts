import { expect, test } from './fixtures/crm.fixture';
import { formatOrderNumber } from './helpers/test-data';

test.describe('Service orders and archive management', () => {
  test('validates required whitespace fields and negative estimated cost', async ({
    page,
    loginPage,
    shellPage,
    servicePage,
  }) => {
    await loginPage.signIn();
    await shellPage.openService();

    const dialog = await servicePage.openCreateDialog();
    await dialog.getByLabel('ПІБ клієнта').fill('   ');
    await dialog.getByLabel('Телефон').fill('   ');
    await dialog.getByLabel('Модель пристрою').fill('   ');
    await dialog.getByLabel('Опис несправності').fill('   ');
    await dialog.getByLabel('Вартість робіт (грн)').fill('-50');
    await dialog.getByLabel('Майстер').click();

    await expect(dialog.getByText('Вкажіть ПІБ клієнта')).toBeVisible();
    await expect(dialog.getByText('Вкажіть номер телефону')).toBeVisible();
    await expect(dialog.getByText('Вкажіть модель пристрою')).toBeVisible();
    await expect(dialog.getByText('Опишіть несправність')).toBeVisible();
    await expect(dialog.getByText('Вартість не може бути відʼємною')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Створити заявку' })).toBeDisabled();
    await expect(page).toHaveURL(/\/crm\/service$/);
  });

  test('creates, edits, archives with Undo, restores with previous status, and deletes in archive', async ({
    page,
    loginPage,
    shellPage,
    servicePage,
    archivePage,
  }) => {
    await loginPage.signIn();
    await shellPage.openService();

    const createDialog = await servicePage.openCreateDialog();
    await createDialog.getByLabel('ПІБ клієнта').fill('Іваненко Марія');
    await createDialog.getByLabel('Телефон').fill('+380 93 555 44 33');
    await createDialog.getByLabel('Модель пристрою').fill('Dell Latitude 5420');
    await createDialog.getByLabel('Опис несправності').fill('Не заряджається батарея');
    await createDialog.getByLabel('Вартість робіт (грн)').fill('1500');
    await createDialog.getByRole('button', { name: 'Створити заявку' }).click();

    const printDialog = page.getByRole('dialog');
    await expect(
      printDialog.getByRole('heading', { name: 'Друк документа (A4 — 2 × A5)' }),
    ).toBeVisible();
    await expect(printDialog.locator('article.a5-sheet')).toHaveCount(2);
    for (const [copyId, copyLabel] of [
      ['customer', 'Примірник замовника'],
      ['seller', 'Примірник продавця'],
    ] as const) {
      const copy = printDialog.locator(`article.a5-sheet[data-copy="${copyId}"]`);
      await expect(copy).toContainText(copyLabel);
      await expect(copy.getByText('Іваненко Марія')).toBeVisible();
    }
    await printDialog.getByRole('button', { name: 'Закрити' }).click();

    await servicePage.filterByStatus('Прийнято');
    await expect(servicePage.row(/Іваненко Марія/)).toBeVisible();
    await expect(servicePage.row(/Мельник Ірина/)).toBeHidden();

    const createdServiceNumber = formatOrderNumber('С', 3);
    const archivedServiceNumber = formatOrderNumber('С', 2);

    await page.getByRole('button', { name: `Редагувати заявку ${createdServiceNumber}` }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel('Виконані роботи / запчастини').fill('Заміна розʼєму живлення');
    await editDialog.getByRole('button', { name: 'Зберегти зміни' }).click();
    await expect(page.getByText(`Заявку ${createdServiceNumber} оновлено`)).toBeVisible();

    // Archive with Undo restores previous status ('Прийнято').
    await page.getByRole('button', { name: `Архівувати заявку ${createdServiceNumber}` }).click();
    await expect(servicePage.row(/Іваненко Марія/)).toBeHidden();
    await page.getByRole('button', { name: 'Скасувати' }).click();
    await expect(servicePage.row(/Іваненко Марія/)).toBeVisible();

    // Re-archive and verify in Archive module.
    await page.getByRole('button', { name: `Архівувати заявку ${createdServiceNumber}` }).click();
    await expect(servicePage.row(/Іваненко Марія/)).toBeHidden();

    await shellPage.openArchive();
    await archivePage.salesTab.click();
    await expect(archivePage.row(/ТОВ "Смарт Офіс"/)).toBeVisible();
    await expect(archivePage.row(/Іваненко Марія/)).toBeHidden();

    await archivePage.serviceTab.click();
    await expect(archivePage.row(/Іваненко Марія/)).toBeVisible();

    await page.getByRole('button', { name: `Друк документа ${createdServiceNumber}` }).click();
    const archivePrintDialog = page.getByRole('dialog');
    await expect(archivePrintDialog.locator('article.a5-sheet')).toHaveCount(2);
    for (const [copyId, copyLabel] of [
      ['customer', 'Примірник замовника'],
      ['seller', 'Примірник продавця'],
    ] as const) {
      const copy = archivePrintDialog.locator(`article.a5-sheet[data-copy="${copyId}"]`);
      await expect(copy).toContainText(copyLabel);
      await expect(copy.getByText('Заміна розʼєму живлення')).toBeVisible();
    }
    await archivePrintDialog.getByRole('button', { name: 'Закрити' }).click();

    // Search + reset filters in Archive.
    await archivePage.searchInput.fill('НемаєТакого');
    await expect(
      page.getByRole('tabpanel').getByText('Записів в архіві за вашим запитом не знайдено.'),
    ).toBeVisible();
    await archivePage.resetFiltersButton.click();
    await expect(archivePage.row(/Іваненко Марія/)).toBeVisible();

    // Restore returns service order to active module with its previous status ('Прийнято').
    await page.getByRole('button', { name: `Відновити ${createdServiceNumber}` }).click();
    await expect(archivePage.row(/Іваненко Марія/)).toBeHidden();
    await expect(
      page.getByText(`Заявку ${createdServiceNumber} відновлено зі статусом «Прийнято»`),
    ).toBeVisible();

    // Delete archived legacy order with destructive confirmation dialog.
    await page.getByRole('button', { name: `Видалити ${archivedServiceNumber}` }).click();
    const confirmDialog = page.getByRole('dialog');
    await expect(
      confirmDialog.getByRole('heading', { name: 'Видалити запис з архіву?' }),
    ).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Видалити' }).click();
    await expect(archivePage.row(/Ткаченко Дмитро/)).toBeHidden();
  });
});
