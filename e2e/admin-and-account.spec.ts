import { expect, test } from './fixtures/crm.fixture';

test.describe('Admin panel and account management', () => {
  test('creates a staff member with custom module permissions and enforces them on login', async ({
    page,
    loginPage,
    shellPage,
  }) => {
    await loginPage.signIn();
    await shellPage.openAdmin();

    await page.getByRole('button', { name: 'Додати співробітника' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Новий співробітник' })).toBeVisible();

    await dialog.getByLabel('Email').fill('tech@evrocomp.ua');
    await dialog.getByLabel('Пароль', { exact: true }).fill('secret123');
    await dialog.getByLabel('Прізвище').fill('Бондар');
    await dialog.getByLabel('Імʼя').fill('Сергій');

    await dialog.getByRole('combobox', { name: 'Роль' }).click();
    await page.getByRole('option', { name: 'Майстер сервісу' }).click();

    await dialog.getByRole('button', { name: 'Створити' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row', { name: /tech@evrocomp\.ua/ })).toBeVisible();

    // Sign out and log in as the newly created technician.
    await shellPage.logout();
    await loginPage.signIn('tech@evrocomp.ua', 'secret123');

    await expect(shellPage.catalogLink).toBeVisible();
    await expect(shellPage.serviceLink).toBeVisible();
    await expect(shellPage.archiveLink).toBeVisible();
    await expect(shellPage.salesLink).toBeHidden();
    await expect(shellPage.adminLink).toBeHidden();

    // Technician cannot view cost price / markup columns or add product button.
    await expect(page.getByRole('button', { name: 'Додати товар' })).toBeHidden();
    await expect(page.getByRole('columnheader', { name: 'Собівартість' })).toBeHidden();
    await expect(page.getByRole('columnheader', { name: 'Націнка' })).toBeHidden();

    // Navigating directly to /crm/admin redirects back to allowed route.
    await page.goto('/crm/admin');
    await expect(page).toHaveURL(/\/crm\/catalog$/);
  });

  test('updates own first name, last name, and password in account panel', async ({
    page,
    loginPage,
    shellPage,
  }) => {
    await loginPage.signIn();
    await shellPage.openAccount();

    await page.getByLabel('Прізвище').fill('Коваленко');
    await page.getByLabel('Імʼя').fill('Олена');
    await page.getByRole('button', { name: 'Зберегти зміни' }).click();
    await expect(page.getByText('Особисті дані збережено')).toBeVisible();
    await expect(page.getByText('Коваленко Олена')).toBeVisible();

    // Password mismatch validation.
    await page.getByLabel('Поточний пароль', { exact: true }).fill('111111');
    await page.getByLabel('Новий пароль', { exact: true }).fill('222222');
    await page.getByLabel('Підтвердження нового пароля', { exact: true }).fill('333333');
    await page.getByLabel('Імʼя').click();
    await expect(page.getByText('Новий пароль та підтвердження не збігаються')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Змінити пароль' })).toBeDisabled();

    // Matching password update succeeds and works on next sign-in.
    await page.getByLabel('Підтвердження нового пароля', { exact: true }).fill('222222');
    await page.getByRole('button', { name: 'Змінити пароль' }).click();
    await expect(page.getByText('Пароль успішно змінено')).toBeVisible();

    await shellPage.logout();
    await loginPage.signIn('admin@evrocomp.ua', '222222');
    await expect(page.getByText('Коваленко Олена')).toBeVisible();
  });
});
