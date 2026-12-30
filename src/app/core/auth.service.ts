import { Injectable, computed, inject, signal } from '@angular/core';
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

export function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    firstName: row.first_name ?? '',
    lastName: row.last_name ?? '',
    role: isUserRole(row.role) ? row.role : 'staff',
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export interface AuthActionResult {
  readonly ok: boolean;
  readonly error?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService).client;

  private readonly _initialized = signal(false);
  private readonly _profile = signal<UserProfile | null>(null);
  private readonly _effectivePermissions = signal<ReadonlySet<PermissionKey>>(new Set());

  readonly initialized = this._initialized.asReadonly();
  readonly profile = this._profile.asReadonly();
  readonly effectivePermissions = this._effectivePermissions.asReadonly();
  readonly isAuthenticated = computed<boolean>(
    () => this._profile() !== null && this._profile()!.isActive,
  );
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
    this.supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT' || !session?.user) {
        this._profile.set(null);
        this._effectivePermissions.set(new Set());
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void this.loadUserContext(session.user.id);
      }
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

    this._profile.set(mapProfileRow(data as ProfileRow));
    return { ok: true };
  }

  async changeOwnPassword(
    currentPassword: string,
    newPassword: string,
  ): Promise<AuthActionResult> {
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

    const profile = mapProfileRow(profileData as ProfileRow);
    if (!profile.isActive) {
      this._profile.set(null);
      this._effectivePermissions.set(new Set());
      return false;
    }

    const [{ data: rolePermRows }, { data: overrideRows }] = await Promise.all([
      this.supabase
        .from('role_permissions')
        .select('permission')
        .eq('role', profile.role),
      this.supabase
        .from('user_permissions')
        .select('user_id, permission, granted')
        .eq('user_id', userId),
    ]);

    const rolePerms: PermissionKey[] = (rolePermRows ?? [])
      .map((row) => (row as { permission: string }).permission)
      .filter(isPermissionKey);

    const overrides: UserPermissionOverride[] = (overrideRows ?? [])
      .filter((row) => isPermissionKey((row as { permission: string }).permission))
      .map((row) => {
        const r = row as { user_id: string; permission: PermissionKey; granted: boolean };
        return { userId: r.user_id, permission: r.permission, granted: Boolean(r.granted) };
      });

    this._profile.set(profile);
    this._effectivePermissions.set(computeEffectivePermissions(profile.role, rolePerms, overrides));
    return true;
  }
}
