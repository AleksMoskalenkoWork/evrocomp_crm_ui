import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '../../core/auth.service';
import { NotificationService } from '../../core/notification.service';

const passwordsMatchValidator: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const newPassword = group.get('newPassword')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;
  if (!confirmPassword) {
    return null;
  }
  return newPassword === confirmPassword ? null : { passwordMismatch: true };
};

@Component({
  selector: 'app-account',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    .account-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 1.25rem;
    }

    .card-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      margin-bottom: 1rem;
    }

    .card-title {
      margin: 0;
      font-size: 1.125rem;
      font-weight: 700;
    }

    .account-form {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
    }

    .card-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 0.5rem;
    }

    .form-error {
      margin: 0.25rem 0;
      color: #b91c1c;
      font-size: 0.85rem;
      font-weight: 500;
    }
  `,
  template: `
    <section>
      <div class="page-header">
        <div>
          <h1 class="page-title">Керування акаунтом</h1>
          <p class="page-subtitle">Особисті дані та зміна пароля для входу в CRM</p>
        </div>
      </div>

      <div class="account-grid">
        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="card-header">
              <h2 class="card-title">Особисті дані</h2>
              @if (roleLabel()) {
                <mat-chip-set aria-label="Ваша роль">
                  <mat-chip highlighted class="chip-info">{{ roleLabel() }}</mat-chip>
                </mat-chip-set>
              }
            </div>

            <form class="account-form" [formGroup]="profileForm" (ngSubmit)="saveProfile()">
              <mat-form-field>
                <mat-label>Email</mat-label>
                <input matInput type="email" [value]="profile()?.email ?? ''" disabled />
              </mat-form-field>

              <mat-form-field>
                <mat-label>Прізвище</mat-label>
                <input
                  matInput
                  type="text"
                  formControlName="lastName"
                  placeholder="Вкажіть прізвище"
                />
              </mat-form-field>

              <mat-form-field>
                <mat-label>Імʼя</mat-label>
                <input
                  matInput
                  type="text"
                  formControlName="firstName"
                  placeholder="Вкажіть імʼя"
                />
              </mat-form-field>

              @if (profileError()) {
                <p class="form-error" role="alert">{{ profileError() }}</p>
              }

              <div class="card-actions">
                <button mat-flat-button type="submit" [disabled]="savingProfile()">
                  {{ savingProfile() ? 'Збереження...' : 'Зберегти зміни' }}
                </button>
              </div>
            </form>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="card-header">
              <h2 class="card-title">Зміна пароля</h2>
            </div>

            <form class="account-form" [formGroup]="passwordForm" (ngSubmit)="savePassword()">
              <mat-form-field>
                <mat-label>Поточний пароль</mat-label>
                <input
                  matInput
                  [type]="hideCurrent() ? 'password' : 'text'"
                  formControlName="currentPassword"
                  autocomplete="current-password"
                  required
                />
                <button
                  mat-icon-button
                  matSuffix
                  type="button"
                  [attr.aria-label]="
                    hideCurrent() ? 'Показати поточний пароль' : 'Приховати поточний пароль'
                  "
                  (click)="hideCurrent.update((v) => !v)"
                >
                  <mat-icon aria-hidden="true">
                    {{ hideCurrent() ? 'visibility' : 'visibility_off' }}
                  </mat-icon>
                </button>
                @if (passwordForm.controls.currentPassword.hasError('required')) {
                  <mat-error>Вкажіть поточний пароль</mat-error>
                }
              </mat-form-field>

              <mat-form-field>
                <mat-label>Новий пароль</mat-label>
                <input
                  matInput
                  [type]="hideNew() ? 'password' : 'text'"
                  formControlName="newPassword"
                  autocomplete="new-password"
                  required
                />
                <button
                  mat-icon-button
                  matSuffix
                  type="button"
                  [attr.aria-label]="hideNew() ? 'Показати новий пароль' : 'Приховати новий пароль'"
                  (click)="hideNew.update((v) => !v)"
                >
                  <mat-icon aria-hidden="true">
                    {{ hideNew() ? 'visibility' : 'visibility_off' }}
                  </mat-icon>
                </button>
                @if (passwordForm.controls.newPassword.hasError('required')) {
                  <mat-error>Вкажіть новий пароль</mat-error>
                } @else if (passwordForm.controls.newPassword.hasError('minlength')) {
                  <mat-error>Пароль має містити щонайменше 6 символів</mat-error>
                }
              </mat-form-field>

              <mat-form-field>
                <mat-label>Підтвердження нового пароля</mat-label>
                <input
                  matInput
                  [type]="hideConfirm() ? 'password' : 'text'"
                  formControlName="confirmPassword"
                  autocomplete="new-password"
                  required
                />
                <button
                  mat-icon-button
                  matSuffix
                  type="button"
                  [attr.aria-label]="
                    hideConfirm()
                      ? 'Показати підтвердження пароля'
                      : 'Приховати підтвердження пароля'
                  "
                  (click)="hideConfirm.update((v) => !v)"
                >
                  <mat-icon aria-hidden="true">
                    {{ hideConfirm() ? 'visibility' : 'visibility_off' }}
                  </mat-icon>
                </button>
                @if (passwordForm.controls.confirmPassword.hasError('required')) {
                  <mat-error>Підтвердіть новий пароль</mat-error>
                }
              </mat-form-field>

              @if (
                passwordForm.hasError('passwordMismatch') &&
                passwordForm.controls.confirmPassword.touched
              ) {
                <p class="form-error" role="alert">Новий пароль та підтвердження не збігаються</p>
              }

              @if (passwordError()) {
                <p class="form-error" role="alert">{{ passwordError() }}</p>
              }

              <div class="card-actions">
                <button
                  mat-flat-button
                  type="submit"
                  [disabled]="passwordForm.invalid || savingPassword()"
                >
                  {{ savingPassword() ? 'Оновлення...' : 'Змінити пароль' }}
                </button>
              </div>
            </form>
          </mat-card-content>
        </mat-card>
      </div>
    </section>
  `,
})
export class AccountComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly notifications = inject(NotificationService);

  protected readonly profile = this.auth.profile;
  protected readonly roleLabel = this.auth.roleLabel;

  protected readonly hideCurrent = signal(true);
  protected readonly hideNew = signal(true);
  protected readonly hideConfirm = signal(true);
  protected readonly savingProfile = signal(false);
  protected readonly savingPassword = signal(false);
  protected readonly profileError = signal<string | null>(null);
  protected readonly passwordError = signal<string | null>(null);

  protected readonly profileForm = this.fb.nonNullable.group({
    lastName: [this.profile()?.lastName ?? ''],
    firstName: [this.profile()?.firstName ?? ''],
  });

  protected readonly passwordForm = this.fb.nonNullable.group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required],
    },
    { validators: passwordsMatchValidator },
  );

  protected async saveProfile(): Promise<void> {
    if (this.savingProfile()) {
      return;
    }
    this.savingProfile.set(true);
    this.profileError.set(null);

    try {
      const { firstName, lastName } = this.profileForm.getRawValue();
      const result = await this.auth.updateOwnProfile(firstName, lastName);
      if (!result.ok) {
        this.profileError.set(result.error ?? 'Не вдалося оновити профіль.');
        return;
      }
      this.notifications.notify('Особисті дані збережено');
    } finally {
      this.savingProfile.set(false);
    }
  }

  protected async savePassword(): Promise<void> {
    if (this.passwordForm.invalid || this.savingPassword()) {
      this.passwordForm.markAllAsTouched();
      return;
    }
    this.savingPassword.set(true);
    this.passwordError.set(null);

    try {
      const { currentPassword, newPassword } = this.passwordForm.getRawValue();
      const result = await this.auth.changeOwnPassword(currentPassword, newPassword);
      if (!result.ok) {
        this.passwordError.set(result.error ?? 'Не вдалося змінити пароль.');
        return;
      }
      this.passwordForm.reset();
      this.notifications.notify('Пароль успішно змінено');
    } finally {
      this.savingPassword.set(false);
    }
  }
}
