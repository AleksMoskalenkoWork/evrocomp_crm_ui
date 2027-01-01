import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from './auth.service';
import { SupabaseService } from './supabase.service';

interface MockSupabaseState {
  profile: {
    id: string;
    email: string;
    first_name: string;
    last_name: string;
    role: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  } | null;
  rolePermissions: { permission: string }[];
  userPermissions: { user_id: string; permission: string; granted: boolean }[];
}

function createMockSupabase(state: MockSupabaseState) {
  const signInWithPassword = vi.fn(
    async ({ email, password }: { email: string; password: string }) => {
      if (email === 'admin@evrocomp.ua' && password === '111111') {
        return { data: { user: { id: 'u-1', email } }, error: null };
      }
      return { data: { user: null }, error: { message: 'Invalid login credentials' } };
    },
  );

  const signOut = vi.fn(async () => ({ error: null }));
  const updateUser = vi.fn(async () => ({ data: {}, error: null }));
  const getSession = vi.fn(async () => ({ data: { session: null }, error: null }));
  const onAuthStateChange = vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } }));

  const from = vi.fn((table: string) => {
    if (table === 'profiles') {
      return {
        select: () => ({
          eq: () => ({
            single: async () => ({
              data: state.profile,
              error: state.profile ? null : { message: 'Not found' },
            }),
          }),
        }),
        update: (patch: { first_name?: string; last_name?: string }) => ({
          eq: () => ({
            select: () => ({
              single: async () => {
                if (!state.profile) {
                  return { data: null, error: { message: 'Not found' } };
                }
                state.profile = {
                  ...state.profile,
                  first_name: patch.first_name ?? state.profile.first_name,
                  last_name: patch.last_name ?? state.profile.last_name,
                };
                return { data: state.profile, error: null };
              },
            }),
          }),
        }),
      };
    }
    if (table === 'role_permissions') {
      return {
        select: () => ({
          eq: async () => ({ data: state.rolePermissions, error: null }),
        }),
      };
    }
    if (table === 'user_permissions') {
      return {
        select: () => ({
          eq: async () => ({ data: state.userPermissions, error: null }),
        }),
      };
    }
    throw new Error(`Unexpected table: ${table}`);
  });

  return {
    client: {
      auth: { signInWithPassword, signOut, updateUser, getSession, onAuthStateChange },
      from,
    },
    mocks: { signInWithPassword, signOut, updateUser },
  };
}

describe('AuthService', () => {
  const baseProfile = {
    id: 'u-1',
    email: 'admin@evrocomp.ua',
    first_name: 'Адмін',
    last_name: 'Єврокомп',
    role: 'admin',
    is_active: true,
    created_at: '2026-12-30T00:00:00Z',
    updated_at: '2026-12-30T00:00:00Z',
  };

  it('signs in with valid credentials and loads profile & permissions', async () => {
    const mock = createMockSupabase({
      profile: { ...baseProfile },
      rolePermissions: [{ permission: 'catalog.view' }],
      userPermissions: [],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    await service.waitUntilInitialized();
    expect(service.isAuthenticated()).toBe(false);

    const result = await service.login('admin@evrocomp.ua', '111111');
    expect(result.ok).toBe(true);
    expect(service.isAuthenticated()).toBe(true);
    expect(service.displayName()).toBe('Єврокомп Адмін');
    expect(service.hasPermission('admin.manage')).toBe(true);
  });

  it('returns Ukrainian error for invalid credentials', async () => {
    const mock = createMockSupabase({
      profile: { ...baseProfile },
      rolePermissions: [],
      userPermissions: [],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    const result = await service.login('admin@evrocomp.ua', 'wrong');
    expect(result.ok).toBe(false);
    expect(result.error).toBe('Невірний email або пароль.');
    expect(service.isAuthenticated()).toBe(false);
  });

  it('rejects inactive user accounts and signs them out', async () => {
    const mock = createMockSupabase({
      profile: { ...baseProfile, is_active: false },
      rolePermissions: [],
      userPermissions: [],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    const result = await service.login('admin@evrocomp.ua', '111111');
    expect(result.ok).toBe(false);
    expect(mock.mocks.signOut).toHaveBeenCalled();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('updates own profile and changes password after verifying current password', async () => {
    const mock = createMockSupabase({
      profile: { ...baseProfile },
      rolePermissions: [],
      userPermissions: [],
    });

    TestBed.configureTestingModule({
      providers: [{ provide: SupabaseService, useValue: { client: mock.client } }],
    });

    const service = TestBed.inject(AuthService);
    await service.login('admin@evrocomp.ua', '111111');

    const profileResult = await service.updateOwnProfile('Іван', 'Коваленко');
    expect(profileResult.ok).toBe(true);
    expect(service.displayName()).toBe('Коваленко Іван');

    const wrongPass = await service.changeOwnPassword('badpass', '222222');
    expect(wrongPass.ok).toBe(false);
    expect(wrongPass.error).toBe('Поточний пароль вказано невірно.');

    const okPass = await service.changeOwnPassword('111111', '222222');
    expect(okPass.ok).toBe(true);
    expect(mock.mocks.updateUser).toHaveBeenCalledWith({ password: '222222' });

    await service.logout();
    expect(service.isAuthenticated()).toBe(false);
  });
});
