import { Injectable, inject, signal } from '@angular/core';
import { ProfileRow, mapProfileRow } from './auth.service';
import {
  PermissionKey,
  StaffMember,
  UserPermissionOverride,
  UserRole,
  computeEffectivePermissions,
  isPermissionKey,
  isUserRole,
} from './permissions';
import { SupabaseService } from './supabase.service';

export interface PermissionOverrideInput {
  readonly permission: PermissionKey;
  readonly granted: boolean;
}

export interface CreateStaffInput {
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: UserRole;
  readonly isActive: boolean;
  readonly overrides: readonly PermissionOverrideInput[];
}

export interface UpdateStaffInput {
  readonly userId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: UserRole;
  readonly isActive: boolean;
  readonly password?: string;
  readonly overrides: readonly PermissionOverrideInput[];
}

@Injectable({ providedIn: 'root' })
export class AdminUsersService {
  private readonly supabase = inject(SupabaseService).client;

  private readonly _staff = signal<readonly StaffMember[]>([]);
  private readonly _rolePermissions = signal<Readonly<Record<UserRole, readonly PermissionKey[]>>>({
    admin: [],
    manager: [],
    technician: [],
    staff: [],
  });
  private readonly _loading = signal(false);

  readonly staff = this._staff.asReadonly();
  readonly rolePermissions = this._rolePermissions.asReadonly();
  readonly loading = this._loading.asReadonly();

  async loadAll(): Promise<void> {
    this._loading.set(true);
    try {
      const [{ data: profileRows, error: profilesError }, { data: rolePermRows, error: roleError }, { data: overrideRows, error: overrideError }] =
        await Promise.all([
          this.supabase
            .from('profiles')
            .select('id, email, first_name, last_name, role, is_active, created_at, updated_at')
            .order('created_at', { ascending: false }),
          this.supabase.from('role_permissions').select('role, permission'),
          this.supabase.from('user_permissions').select('user_id, permission, granted'),
        ]);

      if (profilesError) throw new Error(profilesError.message);
      if (roleError) throw new Error(roleError.message);
      if (overrideError) throw new Error(overrideError.message);

      const roleMap: Record<UserRole, PermissionKey[]> = {
        admin: [],
        manager: [],
        technician: [],
        staff: [],
      };
      for (const row of rolePermRows ?? []) {
        const r = row as { role: string; permission: string };
        if (isUserRole(r.role) && isPermissionKey(r.permission)) {
          roleMap[r.role].push(r.permission);
        }
      }
      this._rolePermissions.set(roleMap);

      const overridesByUser = new Map<string, UserPermissionOverride[]>();
      for (const row of overrideRows ?? []) {
        const r = row as { user_id: string; permission: string; granted: boolean };
        if (!isPermissionKey(r.permission)) continue;
        const list = overridesByUser.get(r.user_id) ?? [];
        list.push({ userId: r.user_id, permission: r.permission, granted: Boolean(r.granted) });
        overridesByUser.set(r.user_id, list);
      }

      const staffList: StaffMember[] = (profileRows ?? []).map((row) => {
        const profile = mapProfileRow(row as ProfileRow);
        const overrides = overridesByUser.get(profile.id) ?? [];
        return {
          ...profile,
          overrides,
          effectivePermissions: computeEffectivePermissions(
            profile.role,
            roleMap[profile.role],
            overrides,
          ),
        };
      });

      this._staff.set(staffList);
    } finally {
      this._loading.set(false);
    }
  }

  async createStaff(input: CreateStaffInput): Promise<void> {
    await this.invokeAdminFunction({
      action: 'create',
      email: input.email.trim().toLowerCase(),
      password: input.password,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      role: input.role,
      isActive: input.isActive,
      overrides: input.overrides,
    });
    await this.loadAll();
  }

  async updateStaff(input: UpdateStaffInput): Promise<void> {
    await this.invokeAdminFunction({
      action: 'update',
      userId: input.userId,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      role: input.role,
      isActive: input.isActive,
      ...(input.password ? { password: input.password } : {}),
      overrides: input.overrides,
    });
    await this.loadAll();
  }

  async deleteStaff(userId: string): Promise<void> {
    await this.invokeAdminFunction({
      action: 'delete',
      userId,
    });
    await this.loadAll();
  }

  private async invokeAdminFunction(body: Record<string, unknown>): Promise<void> {
    const { data, error } = await this.supabase.functions.invoke('admin-users', { body });
    if (error) {
      let message = error.message || 'Помилка виконання операції адміністратора.';
      const context = (error as { context?: Response }).context;
      if (context && typeof context.json === 'function') {
        try {
          const parsed = (await context.json()) as { error?: string };
          if (parsed?.error) {
            message = parsed.error;
          }
        } catch {
          // Keep original error message.
        }
      }
      throw new Error(message);
    }
    if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') {
      throw new Error(data.error);
    }
  }
}
