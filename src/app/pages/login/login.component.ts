import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { BrandMarkComponent } from '../../shared/brand-mark.component';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    BrandMarkComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="welcome-page">
      <div class="brand-animation" aria-hidden="true">
        <app-brand-mark [size]="56" />
        <span class="brand-text">Єврокомп CRM</span>
        <span class="brand-underline"></span>
      </div>

      <h1 class="welcome-title">
        Вас вітає <br />
        система управління <br />
        відносинами з клієнтами
      </h1>

      <mat-card appearance="outlined" class="auth-card">
        <mat-card-content>
          <form class="auth-form" [formGroup]="form" (ngSubmit)="onSubmit()">
            <mat-form-field>
              <mat-label>Email</mat-label>
              <mat-icon matPrefix aria-hidden="true">mail</mat-icon>
              <input
                matInput
                type="email"
                formControlName="email"
                autocomplete="username"
                placeholder="name@evrocomp.ua"
                required
              />
              @if (form.controls.email.hasError('required')) {
                <mat-error>Вкажіть email</mat-error>
              } @else if (form.controls.email.hasError('email')) {
                <mat-error>Некоректний формат email</mat-error>
              }
            </mat-form-field>

            <mat-form-field>
              <mat-label>Пароль</mat-label>
              <mat-icon matPrefix aria-hidden="true">lock</mat-icon>
              <input
                matInput
                [type]="hidePassword() ? 'password' : 'text'"
                formControlName="password"
                autocomplete="current-password"
                required
              />
              <button
                mat-icon-button
                matSuffix
                type="button"
                [attr.aria-label]="hidePassword() ? 'Показати пароль' : 'Приховати пароль'"
                [attr.aria-pressed]="!hidePassword()"
                (click)="togglePasswordVisibility()"
              >
                <mat-icon aria-hidden="true">
                  {{ hidePassword() ? 'visibility' : 'visibility_off' }}
                </mat-icon>
              </button>
              @if (form.controls.password.hasError('required')) {
                <mat-error>Вкажіть пароль</mat-error>
              } @else if (form.controls.password.hasError('minlength')) {
                <mat-error>Пароль має містити щонайменше 6 символів</mat-error>
              }
            </mat-form-field>

            @if (errorMessage()) {
              <p class="auth-error" role="alert">{{ errorMessage() }}</p>
            }

            <button
              mat-flat-button
              type="submit"
              class="login-btn"
              [disabled]="form.invalid || submitting()"
            >
              <mat-icon aria-hidden="true">login</mat-icon>
              {{ submitting() ? 'Вхід...' : 'Вхід' }}
            </button>
          </form>
        </mat-card-content>
      </mat-card>
    </main>
  `,
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly hidePassword = signal(true);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);

  protected readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
  });

  protected togglePasswordVisibility(): void {
    this.hidePassword.update((hidden) => !hidden);
  }

  protected async onSubmit(): Promise<void> {
    if (this.form.invalid || this.submitting()) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    try {
      const { email, password } = this.form.getRawValue();
      const result = await this.auth.login(email, password);
      if (!result.ok) {
        this.errorMessage.set(result.error ?? 'Невірний email або пароль.');
        return;
      }
      await this.router.navigateByUrl(this.auth.firstAllowedRoute());
    } finally {
      this.submitting.set(false);
    }
  }
}
