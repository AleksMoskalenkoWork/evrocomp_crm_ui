import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AdminUsersService } from './admin-users.service';
import { SupabaseService } from './supabase.service';

interface MockAdminState {
  profilesError: { message: string } | null;
  profiles: Record<string, unknown>[];
  rolePermissions: Record<string, unknown>[];
  overrides: Record<string, unknown>[];
}

function setupAdminService(
  state: MockAdminState,
  invokeImpl?: (
    fnName: string,
    opts?: { body?: Record<string, unknown> },
  ) => Promise<{ data: unknown; error: unknown }>,
) {
  const from = vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          order: async () => ({
            data: state.profilesError ? null : state.profiles,
            error: state.profilesError,
          }),
        }),
      };
    }
    if (table === 'role_permissions') {
      return {
        select: async () => ({ data: state.rolePermissions, error: null }),
      };
    }
    if (table === 'user_permissions') {
      return {
        select: async () => ({ data: state.overrides, error: null }),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  const invoke = vi.fn(
    invokeImpl ??
      (async () => ({
        data: { userId: 'u-new' },
        error: null,
      })),
  );

  TestBed.configureTestingModule({
    providers: [
      {
        provide: SupabaseService,
        useValue: { client: { from, functions: { invoke } } },
      },
    ],
  });

  return {
    service: TestBed.inject(AdminUsersService),
    invoke,
  };
}

describe('AdminUsersService', () => {
  const baseState = (): MockAdminState => ({
    profilesError: null,
    profiles: [
      {
        id: 'u-1',
        email: 'admin@evrocomp.ua',
        first_name: 'Олена',
        last_name: 'Коваленко',
        role: 'admin',
        is_active: true,
        created_at: '2026-12-01T00:00:00Z',
        updated_at: '2026-12-01T00:00:00Z',
      },
      {
        id: 'u-2',
        email: 'tech@evrocomp.ua',
        first_name: 'Сергій',
        last_name: 'Бондар',
        role: 'technician',
        is_active: true,
        created_at: '2026-12-02T00:00:00Z',
        updated_at: '2026-12-02T00:00:00Z',
      },
    ],
    rolePermissions: [
      { role: 'technician', permission: 'service.view' },
      { role: 'technician', permission: 'invalid.permission' },
    ],
    overrides: [{ user_id: 'u-2', permission: 'catalog.view', granted: true }],
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('loads staff, role permissions, and clears error state', async () => {
    const state = baseState();
    const { service } = setupAdminService(state);

    await service.loadAll();

    expect(service.error()).toBeNull();
    expect(service.loading()).toBe(false);
    expect(service.staff().length).toBe(2);
    expect(service.rolePermissions().technician).toEqual(['service.view']);
    expect(service.staff()[1].effectivePermissions.has('service.view')).toBe(true);
    expect(service.staff()[1].effectivePermissions.has('catalog.view')).toBe(true);
  });

  it('captures error signal when loading fails and clears it on retry', async () => {
    const state = baseState();
    state.profilesError = { message: 'Database unavailable' };
    const { service } = setupAdminService(state);

    await expect(service.loadAll()).rejects.toThrow('Database unavailable');
    expect(service.error()).toBe('Database unavailable');
    expect(service.loading()).toBe(false);

    state.profilesError = null;
    await service.loadAll();
    expect(service.error()).toBeNull();
    expect(service.staff().length).toBe(2);
  });

  it('invokes admin-users edge function for create, update, and delete', async () => {
    const state = baseState();
    const { service, invoke } = setupAdminService(state);

    await service.createStaff({
      email: 'New@Evrocomp.ua',
      password: 'secret',
      firstName: 'Іван',
      lastName: 'Мельник',
      role: 'staff',
      isActive: true,
      overrides: [{ permission: 'sales.view', granted: true }],
    });
    expect(invoke).toHaveBeenCalledWith('admin-users', {
      body: {
        action: 'create',
        email: 'new@evrocomp.ua',
        password: 'secret',
        firstName: 'Іван',
        lastName: 'Мельник',
        role: 'staff',
        isActive: true,
        overrides: [{ permission: 'sales.view', granted: true }],
      },
    });

    await service.updateStaff({
      userId: 'u-2',
      firstName: 'Сергій',
      lastName: 'Бондар',
      role: 'technician',
      isActive: false,
      overrides: [],
    });
    expect(invoke).toHaveBeenCalledWith('admin-users', {
      body: {
        action: 'update',
        userId: 'u-2',
        firstName: 'Сергій',
        lastName: 'Бондар',
        role: 'technician',
        isActive: false,
        overrides: [],
      },
    });

    await service.deleteStaff('u-2');
    expect(invoke).toHaveBeenCalledWith('admin-users', {
      body: { action: 'delete', userId: 'u-2' },
    });
  });

  it('surfaces JSON error messages from edge function Response context', async () => {
    const state = baseState();
    const { service } = setupAdminService(state, async () => ({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(JSON.stringify({ error: 'Некоректний дозвіл' }), {
          status: 400,
          headers: { 'Content-Type': 'application/json' },
        }),
      },
    }));

    await expect(service.deleteStaff('u-2')).rejects.toThrow('Некоректний дозвіл');
  });
});
