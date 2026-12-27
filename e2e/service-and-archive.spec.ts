import { expect, test } from '@playwright/test';
import { loginToCrm } from './helpers/crm';

test.describe('Service orders and archive management', () => {
  test('creates, edits, archives a service order, then filters, previews, restores, and deletes in archive', async ({
    page,
  }) => {
    await loginToCrm(page);

    await page.getByRole('link', { name: /Сервіс/ }).click();
    await expect(page.getByRole('heading', { name: 'Сервіс' })).toBeVisible();

    await page.getByRole('button', { name: 'Прийняти в ремонт' }).click();
    const createDialog = page.getByRole('dialog');
    await createDialog.getByLabel('ПІБ клієнта').fill('Іваненко Марія');
    await createDialog.getByLabel('Телефон').fill('+380 93 555 44 33');
    await createDialog.getByLabel('Модель пристрою').fill('Dell Latitude 5420');
    await createDialog.getByLabel('Опис несправності').fill('Не заряджається батарея');
    await createDialog.getByLabel('Вартість робіт (грн)').fill('1500');
    await createDialog.getByRole('button', { name: 'Створити заявку' }).click();

    const printDialog = page.getByRole('dialog');
    await expect(
      printDialog.getByRole('heading', { name: 'Друк документа (формат A5)' }),
    ).toBeVisible();
    await expect(printDialog.getByText('Іваненко Марія')).toBeVisible();
    await printDialog.getByRole('button', { name: 'Закрити' }).click();

    await page.getByRole('combobox', { name: 'Статус', exact: true }).click();
    await page.getByRole('option', { name: 'Прийнято' }).click();
    await expect(page.getByRole('row', { name: /Іваненко Марія/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Мельник Ірина/ })).toBeHidden();

    await page.getByRole('button', { name: 'Редагувати заявку С-2026-003' }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel('Виконані роботи / запчастини').fill('Заміна розʼєму живлення');
    await editDialog.getByRole('button', { name: 'Зберегти зміни' }).click();

    await page.getByRole('button', { name: 'Архівувати заявку С-2026-003' }).click();
    await expect(page.getByRole('row', { name: /Іваненко Марія/ })).toBeHidden();

    await page.getByRole('link', { name: /Архів замовлень/ }).click();
    await expect(page.getByRole('heading', { name: 'Архів замовлень' })).toBeVisible();

    await page.getByRole('tab', { name: /Продажі/ }).click();
    await expect(page.getByRole('row', { name: /ТОВ "Смарт Офіс"/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Іваненко Марія/ })).toBeHidden();

    await page.getByRole('tab', { name: /Сервіс/ }).click();
    await expect(page.getByRole('row', { name: /Іваненко Марія/ })).toBeVisible();

    await page.getByRole('button', { name: 'Друк документа С-2026-003' }).click();
    await expect(page.getByRole('dialog').getByText('Заміна розʼєму живлення')).toBeVisible();
    await page.getByRole('dialog').getByRole('button', { name: 'Закрити' }).click();

    await page.getByRole('button', { name: 'Відновити С-2026-003' }).click();
    await expect(page.getByRole('row', { name: /Іваненко Марія/ })).toBeHidden();

    await page.getByRole('button', { name: 'Видалити С-2026-002' }).click();
    const confirmDialog = page.getByRole('dialog');
    await expect(
      confirmDialog.getByRole('heading', { name: 'Видалити запис з архіву?' }),
    ).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Видалити' }).click();
    await expect(page.getByRole('row', { name: /Ткаченко Дмитро/ })).toBeHidden();
  });
});
