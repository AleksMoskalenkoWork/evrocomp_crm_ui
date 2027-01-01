import { ALL_PERMISSIONS, computeEffectivePermissions, formatUserDisplayName } from './permissions';

describe('permissions', () => {
  it('grants all permissions to admin regardless of overrides', () => {
    const effective = computeEffectivePermissions(
      'admin',
      [],
      [{ permission: 'catalog.delete', granted: false }],
    );
    expect(effective.size).toBe(ALL_PERMISSIONS.length);
    expect(effective.has('catalog.delete')).toBe(true);
    expect(effective.has('admin.manage')).toBe(true);
  });

  it('applies grant and revoke overrides on top of role defaults', () => {
    const effective = computeEffectivePermissions(
      'staff',
      ['catalog.view', 'sales.view'],
      [
        { permission: 'sales.view', granted: false },
        { permission: 'catalog.view_cost', granted: true },
      ],
    );
    expect(effective.has('catalog.view')).toBe(true);
    expect(effective.has('sales.view')).toBe(false);
    expect(effective.has('catalog.view_cost')).toBe(true);
  });

  it('formats display name from lastName and firstName with email fallback', () => {
    expect(
      formatUserDisplayName({ firstName: 'Олександр', lastName: 'Петренко', email: 'a@b.ua' }),
    ).toBe('Петренко Олександр');
    expect(formatUserDisplayName({ firstName: '', lastName: '', email: 'admin@evrocomp.ua' })).toBe(
      'admin@evrocomp.ua',
    );
  });
});
