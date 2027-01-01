import { Injectable, inject, signal } from '@angular/core';
import { mapProfileRow } from './auth.service';
import { extractErrorMessage, isRecord } from './error-utils';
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
  private readonly _error = signal<string | null>(null);

  readonly staff = this._staff.asReadonly();
  readonly rolePermissions = this._rolePermissions.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

  async loadAll(): Promise<void> {
    this._loading.set(true);
    this._error.set(null);
    try {
      const [
        { data: profileRows, error: profilesError },
        { data: rolePermRows, error: roleError },
        { data: overrideRows, error: overrideError },
      ] = await Promise.all([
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
        if (isRecord(row) && isUserRole(row['role']) && isPermissionKey(row['permission'])) {
          roleMap[row['role']].push(row['permission']);
        }
      }
      this._rolePermissions.set(roleMap);

      const overridesByUser = new Map<string, UserPermissionOverride[]>();
      for (const row of overrideRows ?? []) {
        if (
          !isRecord(row) ||
          typeof row['user_id'] !== 'string' ||
          !isPermissionKey(row['permission'])
        ) {
          continue;
        }
        const userId = row['user_id'];
        const list = overridesByUser.get(userId) ?? [];
        list.push({
          userId,
          permission: row['permission'],
          granted: Boolean(row['granted']),
        });
        overridesByUser.set(userId, list);
      }

      const staffList: StaffMember[] = (profileRows ?? []).map((row) => {
        const profile = mapProfileRow(row);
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
    } catch (err: unknown) {
      const message = extractErrorMessage(err, 'Не вдалося завантажити список персоналу.');
      this._error.set(message);
      throw new Error(message);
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
      let message = extractErrorMessage(error, 'Помилка виконання операції адміністратора.');
      const context: unknown = isRecord(error) ? error['context'] : undefined;
      if (
        context instanceof Response ||
        (isRecord(context) && typeof context['json'] === 'function')
      ) {
        try {
          const parsed: unknown = await (context instanceof Response
            ? context.json()
            : (context['json'] as () => Promise<unknown>)());
          if (isRecord(parsed) && typeof parsed['error'] === 'string' && parsed['error'].trim()) {
            message = parsed['error'].trim();
          }
        } catch {
          // Keep original error message.
        }
      }
      throw new Error(message);
    }
    if (isRecord(data) && typeof data['error'] === 'string' && data['error'].trim()) {
      throw new Error(data['error'].trim());
    }
  }
}
