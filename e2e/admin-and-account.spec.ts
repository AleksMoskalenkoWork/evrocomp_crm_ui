import { expect, test } from './fixtures/crm.fixture';

test.describe('Admin panel and account management', () => {
  test('creates a staff member with custom module permissions and enforces them on login', async ({
    page,
    loginPage,
    shellPage,
    adminPage,
  }) => {
    await loginPage.signIn();
    await shellPage.openAdmin();

    const dialog = await adminPage.openCreateDialog();
    await adminPage.fillStaffDialog(dialog, {
      email: 'tech@evrocomp.ua',
      password: 'secret123',
      lastName: 'Бондар',
      firstName: 'Сергій',
      role: 'Майстер сервісу',
    });

    await dialog.getByRole('button', { name: 'Створити' }).click();
    await expect(dialog).toBeHidden();
    await expect(adminPage.row(/tech@evrocomp\.ua/)).toBeVisible();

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
    accountPage,
  }) => {
    await loginPage.signIn();
    await shellPage.openAccount();

    await accountPage.lastNameInput.fill('Коваленко');
    await accountPage.firstNameInput.fill('Олена');
    await accountPage.saveProfileButton.click();
    await expect(page.getByText('Особисті дані збережено')).toBeVisible();
    await expect(page.getByText('Коваленко Олена')).toBeVisible();

    // Password mismatch validation.
    await accountPage.currentPasswordInput.fill('111111');
    await accountPage.newPasswordInput.fill('222222');
    await accountPage.confirmPasswordInput.fill('333333');
    await accountPage.firstNameInput.click();
    await expect(page.getByText('Новий пароль та підтвердження не збігаються')).toBeVisible();
    await expect(accountPage.changePasswordButton).toBeDisabled();

    // Matching password update succeeds and works on next sign-in.
    await accountPage.confirmPasswordInput.fill('222222');
    await accountPage.changePasswordButton.click();
    await expect(page.getByText('Пароль успішно змінено')).toBeVisible();

    await shellPage.logout();
    await loginPage.signIn('admin@evrocomp.ua', '222222');
    await expect(page.getByText('Коваленко Олена')).toBeVisible();
  });
});
