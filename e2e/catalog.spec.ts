import { expect, test } from '@playwright/test';
import { loginToCrm } from './helpers/crm';

test.describe('Catalog management', () => {
  test('filters products by search query and category', async ({ page }) => {
    await loginToCrm(page);

    await page.getByLabel('Пошук товарів').fill('Samsung');
    await expect(page.getByRole('row', { name: /SSD Samsung 980/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Lenovo IdeaPad/ })).toBeHidden();

    await page.getByLabel('Пошук товарів').fill('');
    await page.getByRole('combobox', { name: 'Категорія' }).click();
    await page.getByRole('option', { name: 'Монітори' }).click();
    await expect(page.getByRole('row', { name: /Dell S2421HN/ })).toBeVisible();
    await expect(page.getByRole('row', { name: /Logitech M185/ })).toBeHidden();
  });

  test('validates whitespace, creates, persists, edits, and confirms deletion of a product', async ({
    page,
  }) => {
    await loginToCrm(page);

    await page.getByRole('button', { name: 'Додати товар' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Новий товар' })).toBeVisible();

    await dialog.getByLabel('Назва товару').fill('   ');
    await dialog.getByLabel('Артикул (SKU)').fill('   ');
    await expect(dialog.getByRole('button', { name: 'Додати в каталог' })).toBeDisabled();

    await dialog.getByLabel('Назва товару').fill('Клавіатура Keychron K2');
    await dialog.getByLabel('Артикул (SKU)').fill('KEY-K2-PRO');
    await dialog.getByRole('combobox', { name: 'Категорія' }).click();
    await page.getByRole('option', { name: 'Периферія' }).click();
    await dialog.getByLabel('Ціна (грн)').fill('4200');
    await dialog.getByLabel('Кількість на складі').fill('7');
    await dialog.getByLabel('Гарантія (міс.)').fill('12');
    await dialog.getByLabel('Короткий опис / характеристики').fill('Механічна, бездротова');
    await dialog.getByRole('button', { name: 'Додати в каталог' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /Клавіатура Keychron K2/ })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('row', { name: /Клавіатура Keychron K2/ })).toBeVisible();

    await page.getByRole('button', { name: 'Редагувати Клавіатура Keychron K2' }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel('Назва товару').fill('Клавіатура Keychron K2 Max');
    await editDialog.getByRole('button', { name: 'Зберегти зміни' }).click();
    await expect(page.getByRole('row', { name: /Клавіатура Keychron K2 Max/ })).toBeVisible();

    await page.getByRole('button', { name: 'Видалити Клавіатура Keychron K2 Max' }).click();
    const confirmCancel = page.getByRole('dialog');
    await expect(confirmCancel.getByRole('heading', { name: 'Видалити товар?' })).toBeVisible();
    await confirmCancel.getByRole('button', { name: 'Скасувати' }).click();
    await expect(page.getByRole('row', { name: /Клавіатура Keychron K2 Max/ })).toBeVisible();

    await page.getByRole('button', { name: 'Видалити Клавіатура Keychron K2 Max' }).click();
    const confirmDelete = page.getByRole('dialog');
    await confirmDelete.getByRole('button', { name: 'Видалити' }).click();
    await expect(page.getByRole('row', { name: /Клавіатура Keychron K2 Max/ })).toBeHidden();
  });
});
