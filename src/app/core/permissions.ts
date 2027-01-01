export const USER_ROLES = ['admin', 'manager', 'technician', 'staff'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Readonly<Record<UserRole, string>> = {
  admin: 'Адміністратор',
  manager: 'Менеджер',
  technician: 'Майстер сервісу',
  staff: 'Співробітник',
};

export const ALL_PERMISSIONS = [
  'catalog.view',
  'catalog.create',
  'catalog.edit',
  'catalog.delete',
  'catalog.view_cost',
  'sales.view',
  'sales.create',
  'sales.edit_status',
  'sales.archive',
  'sales.print',
  'service.view',
  'service.create',
  'service.edit',
  'service.archive',
  'service.print',
  'archive.view',
  'archive.restore',
  'archive.delete',
  'archive.print',
  'admin.manage',
] as const;

export type PermissionKey = (typeof ALL_PERMISSIONS)[number];

export interface PermissionMeta {
  readonly key: PermissionKey;
  readonly label: string;
}

export interface PermissionGroup {
  readonly id: string;
  readonly title: string;
  readonly items: readonly PermissionMeta[];
}

export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  {
    id: 'catalog',
    title: 'Каталог товарів',
    items: [
      { key: 'catalog.view', label: 'Перегляд каталогу' },
      { key: 'catalog.create', label: 'Додавання товарів та генерація артикула' },
      { key: 'catalog.edit', label: 'Редагування товарів' },
      { key: 'catalog.delete', label: 'Видалення товарів' },
      { key: 'catalog.view_cost', label: 'Перегляд та редагування собівартості й націнки' },
    ],
  },
  {
    id: 'sales',
    title: 'Продажі',
    items: [
      { key: 'sales.view', label: 'Перегляд продажів' },
      { key: 'sales.create', label: 'Оформлення нових замовлень' },
      { key: 'sales.edit_status', label: 'Зміна статусу замовлень' },
      { key: 'sales.archive', label: 'Архівування продажів' },
      { key: 'sales.print', label: 'Друк товарного чеку A5' },
    ],
  },
  {
    id: 'service',
    title: 'Сервіс',
    items: [
      { key: 'service.view', label: 'Перегляд сервісних заявок' },
      { key: 'service.create', label: 'Прийом пристроїв у ремонт' },
      { key: 'service.edit', label: 'Редагування заявок і статусів' },
      { key: 'service.archive', label: 'Архівування заявок' },
      { key: 'service.print', label: 'Друк квитанцій A5' },
    ],
  },
  {
    id: 'archive',
    title: 'Архів замовлень',
    items: [
      { key: 'archive.view', label: 'Перегляд архіву' },
      { key: 'archive.restore', label: 'Відновлення записів із архіву' },
      { key: 'archive.delete', label: 'Остаточне видалення з архіву' },
      { key: 'archive.print', label: 'Повторний друк A5' },
    ],
  },
  {
    id: 'admin',
    title: 'Адміністрування',
    items: [{ key: 'admin.manage', label: 'Керування персоналом, ролями та доступом' }],
  },
];

export interface UserProfile {
  readonly id: string;
  readonly email: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: UserRole;
  readonly isActive: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UserPermissionOverride {
  readonly userId: string;
  readonly permission: PermissionKey;
  readonly granted: boolean;
}

export interface StaffMember extends UserProfile {
  readonly overrides: readonly UserPermissionOverride[];
  readonly effectivePermissions: ReadonlySet<PermissionKey>;
}

export function isUserRole(value: unknown): value is UserRole {
  return USER_ROLES.some((r) => r === value);
}

export function isPermissionKey(value: unknown): value is PermissionKey {
  return ALL_PERMISSIONS.some((p) => p === value);
}

export function formatUserDisplayName(
  profile: Pick<UserProfile, 'firstName' | 'lastName' | 'email'>,
): string {
  const full = `${profile.lastName} ${profile.firstName}`.trim();
  return full || profile.email;
}

export function computeEffectivePermissions(
  role: UserRole,
  rolePermissions: readonly PermissionKey[],
  overrides: readonly Pick<UserPermissionOverride, 'permission' | 'granted'>[],
): ReadonlySet<PermissionKey> {
  if (role === 'admin') {
    return new Set<PermissionKey>(ALL_PERMISSIONS);
  }
  const result = new Set<PermissionKey>(rolePermissions);
  for (const override of overrides) {
    if (override.granted) {
      result.add(override.permission);
    } else {
      result.delete(override.permission);
    }
  }
  return result;
}
