import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { isRecord } from './error-utils';
import {
  PermissionKey,
  ROLE_LABELS,
  UserPermissionOverride,
  UserProfile,
  computeEffectivePermissions,
  formatUserDisplayName,
  isPermissionKey,
  isUserRole,
} from './permissions';
import { SupabaseService } from './supabase.service';

export interface ProfileRow {
  readonly id: string;
  readonly email: string;
  readonly first_name: string;
  readonly last_name: string;
  readonly role: string;
  readonly is_active: boolean;
  readonly created_at: string;
  readonly updated_at: string;
}

function readStringField(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  return typeof value === 'string' ? value : '';
}

export function mapProfileRow(row: unknown): UserProfile {
  if (!isRecord(row)) {
    throw new Error('Некоректний формат профілю користувача.');
  }
  const roleValue = row['role'];
  return {
    id: readStringField(row, 'id'),
    email: readStringField(row, 'email'),
    firstName: readStringField(row, 'first_name'),
    lastName: readStringField(row, 'last_name'),
    role: isUserRole(roleValue) ? roleValue : 'staff',
    isActive: Boolean(row['is_active']),
    createdAt: readStringField(row, 'created_at'),
    updatedAt: readStringField(row, 'updated_at'),
  };
}

export interface AuthActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly destroyRef = inject(DestroyRef);
  private readonly supabase = inject(SupabaseService).client;

  private readonly _initialized = signal(false);
  private readonly _profile = signal<UserProfile | null>(null);
  private readonly _effectivePermissions = signal<ReadonlySet<PermissionKey>>(new Set());

  readonly initialized = this._initialized.asReadonly();
  readonly profile = this._profile.asReadonly();
  readonly effectivePermissions = this._effectivePermissions.asReadonly();
  readonly isAuthenticated = computed<boolean>(() => this._profile()?.isActive === true);
  readonly currentUser = computed<string | null>(() => {
    const profile = this._profile();
    return profile ? formatUserDisplayName(profile) : null;
  });
  readonly displayName = computed<string>(() => this.currentUser() ?? 'Користувач');
  readonly roleLabel = computed<string>(() => {
    const profile = this._profile();
    return profile ? ROLE_LABELS[profile.role] : '';
  });

  private readonly initPromise: Promise<void>;

  constructor() {
    this.initPromise = this.bootstrapSession();
    const authSubscription = this.supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        this._profile.set(null);
        this._effectivePermissions.set(new Set());
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void this.loadUserContext(session.user.id);
      }
    });
    this.destroyRef.onDestroy(() => {
      authSubscription?.data?.subscription?.unsubscribe();
    });
  }

  waitUntilInitialized(): Promise<void> {
    return this.initPromise;
  }

  hasPermission(permission: PermissionKey): boolean {
    if (!this.isAuthenticated()) {
      return false;
    }
    return this._effectivePermissions().has(permission);
  }

  firstAllowedRoute(): string {
    if (this.hasPermission('catalog.view')) return '/crm/catalog';
    if (this.hasPermission('sales.view')) return '/crm/sales';
    if (this.hasPermission('service.view')) return '/crm/service';
    if (this.hasPermission('archive.view')) return '/crm/archive';
    if (this.hasPermission('admin.manage')) return '/crm/admin';
    return '/crm/account';
  }

  async login(email: string, password: string): Promise<AuthActionResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await this.supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });

    if (error || !data.user) {
      const msg = error?.message?.toLowerCase() ?? '';
      if (msg.includes('invalid login credentials') || msg.includes('invalid credentials')) {
        return { ok: false, error: 'Невірний email або пароль.' };
      }
      if (msg.includes('email not confirmed')) {
        return { ok: false, error: 'Email ще не підтверджено.' };
      }
      return { ok: false, error: error?.message ?? 'Не вдалося увійти в систему.' };
    }

    const loaded = await this.loadUserContext(data.user.id);
    if (!loaded) {
      await this.supabase.auth.signOut();
      return {
        ok: false,
        error: 'Обліковий запис заблоковано або не має доступу до системи.',
      };
    }

    return { ok: true };
  }

  async logout(): Promise<void> {
    await this.supabase.auth.signOut();
    this._profile.set(null);
    this._effectivePermissions.set(new Set());
  }

  async updateOwnProfile(firstName: string, lastName: string): Promise<AuthActionResult> {
    const profile = this._profile();
    if (!profile) {
      return { ok: false, error: 'Користувач не авторизований.' };
    }

    const { data, error } = await this.supabase
      .from('profiles')
      .update({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
      })
      .eq('id', profile.id)
      .select('id, email, first_name, last_name, role, is_active, created_at, updated_at')
      .single();

    if (error || !data) {
      return { ok: false, error: error?.message ?? 'Не вдалося оновити профіль.' };
    }

    this._profile.set(mapProfileRow(data));
    return { ok: true };
  }

  async changeOwnPassword(currentPassword: string, newPassword: string): Promise<AuthActionResult> {
    const profile = this._profile();
    if (!profile) {
      return { ok: false, error: 'Користувач не авторизований.' };
    }

    const verify = await this.supabase.auth.signInWithPassword({
      email: profile.email,
      password: currentPassword,
    });

    if (verify.error) {
      return { ok: false, error: 'Поточний пароль вказано невірно.' };
    }

    const { error } = await this.supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { ok: false, error: error.message || 'Не вдалося змінити пароль.' };
    }

    return { ok: true };
  }

  private async bootstrapSession(): Promise<void> {
    try {
      const { data } = await this.supabase.auth.getSession();
      if (data.session?.user) {
        const loaded = await this.loadUserContext(data.session.user.id);
        if (!loaded) {
          await this.supabase.auth.signOut();
        }
      }
    } catch {
      this._profile.set(null);
      this._effectivePermissions.set(new Set());
    } finally {
      this._initialized.set(true);
    }
  }

  private async loadUserContext(userId: string): Promise<boolean> {
    const { data: profileData, error: profileError } = await this.supabase
      .from('profiles')
      .select('id, email, first_name, last_name, role, is_active, created_at, updated_at')
      .eq('id', userId)
      .single();

    if (profileError || !profileData) {
      this._profile.set(null);
      this._effectivePermissions.set(new Set());
      return false;
    }

    const profile = mapProfileRow(profileData);
    if (!profile.isActive) {
      this._profile.set(null);
      this._effectivePermissions.set(new Set());
      return false;
    }

    const [{ data: rolePermRows }, { data: overrideRows }] = await Promise.all([
      this.supabase.from('role_permissions').select('permission').eq('role', profile.role),
      this.supabase
        .from('user_permissions')
        .select('user_id, permission, granted')
        .eq('user_id', userId),
    ]);

    const rolePerms: PermissionKey[] = [];
    for (const row of rolePermRows ?? []) {
      if (isRecord(row) && isPermissionKey(row['permission'])) {
        rolePerms.push(row['permission']);
      }
    }

    const overrides: UserPermissionOverride[] = [];
    for (const row of overrideRows ?? []) {
      if (
        isRecord(row) &&
        typeof row['user_id'] === 'string' &&
        isPermissionKey(row['permission'])
      ) {
        overrides.push({
          userId: row['user_id'],
          permission: row['permission'],
          granted: Boolean(row['granted']),
        });
      }
    }

    this._profile.set(profile);
    this._effectivePermissions.set(computeEffectivePermissions(profile.role, rolePerms, overrides));
    return true;
  }
}
