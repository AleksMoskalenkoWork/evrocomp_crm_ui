import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import {
  MAT_DIALOG_DATA,
  MatDialogActions,
  MatDialogClose,
  MatDialogContent,
  MatDialogRef,
  MatDialogTitle,
} from '@angular/material/dialog';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { AdminUsersService, PermissionOverrideInput } from '../../core/admin-users.service';
import { extractErrorMessage } from '../../core/error-utils';
import {
  PERMISSION_GROUPS,
  PermissionKey,
  ROLE_LABELS,
  StaffMember,
  USER_ROLES,
  UserRole,
} from '../../core/permissions';

export interface StaffDialogData {
  readonly member: StaffMember | null;
  readonly isSelf: boolean;
}

@Component({
  selector: 'app-staff-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogTitle,
    MatDialogContent,
    MatDialogActions,
    MatDialogClose,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatCheckboxModule,
    MatSlideToggleModule,
    MatDividerModule,
    MatIconModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .toggle-row {
      display: flex;
      align-items: center;
      min-height: 56px;
    }

    .permissions-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.5rem;
      margin: 1rem 0 0.5rem;
    }

    .permissions-title {
      margin: 0;
      font-size: 1rem;
      font-weight: 600;
    }

    .admin-note {
      margin: 0.5rem 0;
      font-size: 0.875rem;
      color: var(--mat-sys-on-surface-variant);
    }

    .perm-groups {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
      gap: 0.75rem;
      margin-top: 0.5rem;
    }

    .perm-group {
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: 8px;
      padding: 0.75rem;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }

    .perm-group-title {
      font-size: 0.875rem;
      font-weight: 700;
      color: var(--mat-sys-primary);
      margin-bottom: 0.25rem;
    }

    .perm-override-tag {
      font-size: 0.72rem;
      color: #1e40af;
      margin-left: 0.25rem;
    }
  `,
  template: `
    <h2 mat-dialog-title>
      {{ data.member ? 'Редагувати співробітника' : 'Новий співробітник' }}
    </h2>

    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Email</mat-label>
            <input
              matInput
              type="email"
              formControlName="email"
              placeholder="user@evrocomp.ua"
              required
            />
            @if (form.controls.email.hasError('required')) {
              <mat-error>Вкажіть email</mat-error>
            } @else if (form.controls.email.hasError('email')) {
              <mat-error>Некоректний формат email</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>{{ data.member ? 'Новий пароль (необовʼязково)' : 'Пароль' }}</mat-label>
            <input
              matInput
              [type]="hidePassword() ? 'password' : 'text'"
              formControlName="password"
              [required]="!data.member"
              autocomplete="new-password"
            />
            <button
              mat-icon-button
              matSuffix
              type="button"
              [attr.aria-label]="hidePassword() ? 'Показати пароль' : 'Приховати пароль'"
              (click)="hidePassword.update((v) => !v)"
            >
              <mat-icon aria-hidden="true">
                {{ hidePassword() ? 'visibility' : 'visibility_off' }}
              </mat-icon>
            </button>
            @if (form.controls.password.hasError('required')) {
              <mat-error>Вкажіть пароль</mat-error>
            } @else if (form.controls.password.hasError('minlength')) {
              <mat-error>Мінімум 6 символів</mat-error>
            }
          </mat-form-field>

          <mat-form-field>
            <mat-label>Прізвище</mat-label>
            <input matInput type="text" formControlName="lastName" placeholder="Петренко" />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Імʼя</mat-label>
            <input matInput type="text" formControlName="firstName" placeholder="Олександр" />
          </mat-form-field>

          <mat-form-field>
            <mat-label>Роль</mat-label>
            <mat-select formControlName="role" (valueChange)="onRoleChange($event)" required>
              @for (role of roles; track role) {
                <mat-option [value]="role">{{ roleLabels[role] }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <div class="toggle-row">
            <mat-slide-toggle formControlName="isActive">
              Обліковий запис активний
            </mat-slide-toggle>
          </div>
        </div>

        <mat-divider />

        <div class="permissions-header">
          <h3 class="permissions-title">Доступ до модулів та функціоналу</h3>
          @if (selectedRole() !== 'admin' && overrides().size > 0) {
            <button mat-button type="button" (click)="resetOverrides()">
              Скинути до прав ролі
            </button>
          }
        </div>

        @if (selectedRole() === 'admin') {
          <p class="admin-note">
            Роль «Адміністратор» має повний доступ до всіх модулів та функцій системи.
          </p>
        } @else {
          <div class="perm-groups">
            @for (group of permissionGroups; track group.id) {
              <div class="perm-group">
                <div class="perm-group-title">{{ group.title }}</div>
                @for (item of group.items; track item.key) {
                  <mat-checkbox
                    [checked]="isEffective(item.key)"
                    (change)="togglePermission(item.key, $event.checked)"
                  >
                    {{ item.label }}
                    @if (hasOverride(item.key)) {
                      <span class="perm-override-tag">(індив.)</span>
                    }
                  </mat-checkbox>
                }
              </div>
            }
          </div>
        }

        @if (errorMessage()) {
          <p class="inline-alert" role="alert">{{ errorMessage() }}</p>
        }
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-stroked-button type="button" mat-dialog-close>Скасувати</button>
        <button mat-flat-button type="submit" [disabled]="form.invalid || saving()">
          {{ saving() ? 'Збереження...' : data.member ? 'Зберегти зміни' : 'Створити' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class StaffDialogComponent {
  private readonly fb = inject(FormBuilder);
  private readonly adminService = inject(AdminUsersService);
  private readonly dialogRef = inject(MatDialogRef<StaffDialogComponent, boolean>);
  protected readonly data = inject<StaffDialogData>(MAT_DIALOG_DATA);

  protected readonly roles = USER_ROLES;
  protected readonly roleLabels = ROLE_LABELS;
  protected readonly permissionGroups = PERMISSION_GROUPS;

  protected readonly hidePassword = signal(true);
  protected readonly saving = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly selectedRole = signal<UserRole>(this.data.member?.role ?? 'staff');
  protected readonly overrides = signal<ReadonlyMap<PermissionKey, boolean>>(
    new Map((this.data.member?.overrides ?? []).map((o) => [o.permission, o.granted])),
  );

  protected readonly roleDefaults = computed<ReadonlySet<PermissionKey>>(() => {
    const role = this.selectedRole();
    return new Set(this.adminService.rolePermissions()[role] ?? []);
  });

  protected readonly form = this.fb.nonNullable.group({
    email: [
      { value: this.data.member?.email ?? '', disabled: Boolean(this.data.member) },
      [Validators.required, Validators.email],
    ],
    password: [
      '',
      this.data.member ? [Validators.minLength(6)] : [Validators.required, Validators.minLength(6)],
    ],
    lastName: [this.data.member?.lastName ?? ''],
    firstName: [this.data.member?.firstName ?? ''],
    role: this.fb.nonNullable.control<UserRole>(
      { value: this.data.member?.role ?? 'staff', disabled: this.data.isSelf },
      Validators.required,
    ),
    isActive: this.fb.nonNullable.control({
      value: this.data.member?.isActive ?? true,
      disabled: this.data.isSelf,
    }),
  });

  protected onRoleChange(role: UserRole): void {
    this.selectedRole.set(role);
    this.overrides.set(new Map());
  }

  protected isEffective(key: PermissionKey): boolean {
    const override = this.overrides().get(key);
    if (override !== undefined) {
      return override;
    }
    return this.roleDefaults().has(key);
  }

  protected hasOverride(key: PermissionKey): boolean {
    return this.overrides().has(key);
  }

  protected togglePermission(key: PermissionKey, checked: boolean): void {
    const next = new Map(this.overrides());
    const roleDefault = this.roleDefaults().has(key);
    if (checked === roleDefault) {
      next.delete(key);
    } else {
      next.set(key, checked);
    }
    this.overrides.set(next);
  }

  protected resetOverrides(): void {
    this.overrides.set(new Map());
  }

  protected async save(): Promise<void> {
    if (this.form.invalid || this.saving()) {
      this.form.markAllAsTouched();
      return;
    }

    this.saving.set(true);
    this.errorMessage.set(null);

    try {
      const value = this.form.getRawValue();
      const role = this.selectedRole();
      const overrideList: PermissionOverrideInput[] =
        role === 'admin'
          ? []
          : Array.from(this.overrides().entries()).map(([permission, granted]) => ({
              permission,
              granted,
            }));

      if (this.data.member) {
        await this.adminService.updateStaff({
          userId: this.data.member.id,
          firstName: value.firstName,
          lastName: value.lastName,
          role,
          isActive: value.isActive,
          password: value.password || undefined,
          overrides: overrideList,
        });
      } else {
        await this.adminService.createStaff({
          email: value.email,
          password: value.password,
          firstName: value.firstName,
          lastName: value.lastName,
          role,
          isActive: value.isActive,
          overrides: overrideList,
        });
      }

      this.dialogRef.close(true);
    } catch (err: unknown) {
      this.errorMessage.set(extractErrorMessage(err, 'Не вдалося зберегти співробітника.'));
    } finally {
      this.saving.set(false);
    }
  }
}
