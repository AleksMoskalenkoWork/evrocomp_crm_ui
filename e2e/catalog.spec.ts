import { expect, test } from './fixtures/crm.fixture';

test.describe('Catalog management', () => {
  test('filters products by search query and category with empty state reset', async ({
    page,
    loginPage,
    catalogPage,
  }) => {
    await loginPage.signIn();

    await catalogPage.searchInput.fill('Samsung');
    await expect(catalogPage.row(/SSD Samsung 980/)).toBeVisible();
    await expect(catalogPage.row(/Lenovo IdeaPad/)).toBeHidden();
    await expect(page.getByText('Показано 1 з 6')).toBeVisible();

    await catalogPage.clearSearchButton.click();
    await expect(catalogPage.searchInput).toHaveValue('');
    await expect(page.getByText('Показано 6 з 6')).toBeVisible();

    await catalogPage.filterByCategory('Монітори');
    await expect(catalogPage.row(/Dell S2421HN/)).toBeVisible();
    await expect(catalogPage.row(/Logitech M185/)).toBeHidden();

    await catalogPage.searchInput.fill('НеіснуючийТоварXYZ');
    await expect(page.getByText('Товарів за вашим запитом не знайдено.')).toBeVisible();

    await catalogPage.resetFiltersButton.click();
    await expect(catalogPage.searchInput).toHaveValue('');
    await expect(catalogPage.row(/Logitech M185/)).toBeVisible();
    await expect(page.getByText('Показано 6 з 6')).toBeVisible();
  });

  test('allows optional fields and generates a 6-digit SKU', async ({
    page,
    loginPage,
    catalogPage,
  }) => {
    await loginPage.signIn();

    const dialog = await catalogPage.openCreateDialog();
    await expect(dialog.getByRole('button', { name: 'Додати в каталог' })).toBeEnabled();

    await catalogPage.generateSkuButton(dialog).click();
    await expect(dialog.getByLabel('Артикул (SKU)')).toHaveValue(/^\d{6}$/);

    // Clear SKU as well to confirm every single field is optional.
    await dialog.getByLabel('Артикул (SKU)').fill('');
    await dialog.getByRole('button', { name: 'Додати в каталог' }).click();

    await expect(dialog).toBeHidden();
    const createdRow = catalogPage.row(/Без назви/);
    await expect(createdRow).toBeVisible();
    await expect(createdRow).toContainText('0 шт.');
    await expect(createdRow).toContainText('0 грн');
    await expect(page.getByText('Товар «Без назви» додано до каталогу')).toBeVisible();
  });

  test('validates duplicate SKU and negative numbers', async ({ page, loginPage, catalogPage }) => {
    await loginPage.signIn();

    const dialog = await catalogPage.openCreateDialog();
    await catalogPage.fillProductDialog(dialog, {
      costPrice: '-50',
      price: '-100',
      stock: '-1',
      warrantyMonths: '-6',
    });
    await dialog.getByLabel('Короткий опис / характеристики').click();

    await expect(dialog.getByText('Вхідна ціна не може бути відʼємною')).toBeVisible();
    await expect(dialog.getByText('Ціна продажу не може бути відʼємною')).toBeVisible();
    await expect(dialog.getByText('Кількість не може бути відʼємною')).toBeVisible();
    await expect(dialog.getByText('Гарантія не може бути відʼємною')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Додати в каталог' })).toBeDisabled();

    // Case-insensitive duplicate SKU check against seeded product NB-LEN-15.
    await catalogPage.fillProductDialog(dialog, {
      name: 'Новий ноутбук',
      sku: '  nb-len-15  ',
      costPrice: '800',
      price: '1000',
      stock: '1',
      warrantyMonths: '12',
    });
    await dialog.getByLabel('Короткий опис / характеристики').click();
    await expect(dialog.getByText('Товар із таким артикулом уже існує')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Додати в каталог' })).toBeDisabled();
    await expect(page).toHaveURL(/\/crm\/catalog$/);
  });

  test('creates, persists, edits, cancels and confirms deletion with feedback', async ({
    page,
    loginPage,
    catalogPage,
  }) => {
    await loginPage.signIn();

    const dialog = await catalogPage.openCreateDialog();
    await catalogPage.fillProductDialog(dialog, {
      name: 'Клавіатура Keychron K2',
      sku: 'KEY-K2-PRO',
      category: 'Периферія',
      costPrice: '3000',
      price: '4200',
      stock: '7',
      warrantyMonths: '12',
      description: 'Механічна, бездротова',
    });
    await dialog.getByRole('button', { name: 'Додати в каталог' }).click();

    await expect(dialog).toBeHidden();
    const createdRow = catalogPage.row(/Клавіатура Keychron K2/);
    await expect(createdRow).toBeVisible();
    await expect(createdRow).toContainText('7 шт.');
    await expect(createdRow).toContainText(/3[,\s]000 грн/);
    await expect(createdRow).toContainText(/4[,\s]200 грн/);
    await expect(createdRow).toContainText(/\+1[,\s]200 грн/);
    await expect(createdRow).toContainText('+40%');
    await expect(page.getByText('Товар «Клавіатура Keychron K2» додано до каталогу')).toBeVisible();

    await page.reload();
    await expect(catalogPage.row(/Клавіатура Keychron K2/)).toBeVisible();

    await page.getByRole('button', { name: 'Редагувати Клавіатура Keychron K2' }).click();
    const editDialog = page.getByRole('dialog');
    await editDialog.getByLabel('Назва товару').fill('Клавіатура Keychron K2 Max');
    await editDialog.getByRole('button', { name: 'Зберегти зміни' }).click();
    await expect(catalogPage.row(/Клавіатура Keychron K2 Max/)).toBeVisible();
    await expect(page.getByText('Товар «Клавіатура Keychron K2 Max» оновлено')).toBeVisible();

    await page.getByRole('button', { name: 'Видалити Клавіатура Keychron K2 Max' }).click();
    const confirmCancel = page.getByRole('dialog');
    await expect(confirmCancel.getByRole('heading', { name: 'Видалити товар?' })).toBeVisible();
    await expect(confirmCancel.getByText(/На складі обліковується 7 шт\./)).toBeVisible();
    await confirmCancel.getByRole('button', { name: 'Скасувати' }).click();
    await expect(catalogPage.row(/Клавіатура Keychron K2 Max/)).toBeVisible();

    await page.getByRole('button', { name: 'Видалити Клавіатура Keychron K2 Max' }).click();
    const confirmDelete = page.getByRole('dialog');
    await confirmDelete.getByRole('button', { name: 'Видалити' }).click();
    await expect(catalogPage.row(/Клавіатура Keychron K2 Max/)).toBeHidden();
    await expect(page.getByText('Товар «Клавіатура Keychron K2 Max» видалено')).toBeVisible();
  });

  test('shows actionable empty state when catalog has no products', async ({
    page,
    loginPage,
    catalogPage,
    seedCrmData,
  }) => {
    await seedCrmData({ products: [], sales: [], services: [] });
    await loginPage.signIn();

    await expect(page.getByText('У каталозі ще немає товарів.')).toBeVisible();
    await expect(catalogPage.addButton).toBeVisible();
  });

  test('displays error banner on load failure and recovers on retry', async ({
    page,
    loginPage,
    catalogPage,
    checkA11y,
  }) => {
    let shouldFail = true;
    await page.route(
      /https:\/\/tbaqszeyvktgkmvsvhhq\.supabase\.co\/rest\/v1\/products.*/,
      async (route) => {
        if (shouldFail) {
          shouldFail = false;
          await route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Тимчасова помилка сервера каталогу' }),
          });
          return;
        }
        await route.fallback();
      },
    );

    await loginPage.signIn();

    const errorBanner = page.getByRole('alert');
    await expect(errorBanner).toBeVisible();
    await expect(errorBanner).toContainText('Тимчасова помилка сервера каталогу');
    await checkA11y();

    await page.getByRole('button', { name: 'Спробувати ще раз' }).click();
    await expect(errorBanner).toBeHidden();
    await expect(catalogPage.row(/SSD Samsung 980/)).toBeVisible();
  });
});
