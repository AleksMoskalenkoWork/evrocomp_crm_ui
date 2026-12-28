import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="welcome-page">
      <div class="brand-animation" aria-hidden="true">
        <span class="brand-text">Єврокомп CRM</span>
        <span class="brand-underline"></span>
      </div>

      <h1 class="welcome-title">
        Вас вітає <br>
        система управління <br>
        відносинами з клієнтами
      </h1>

      <mat-card appearance="outlined" class="auth-card">
        <mat-card-content>
          <form class="auth-form" [formGroup]="form" (ngSubmit)="onSubmit()">
            <mat-form-field>
              <mat-label>Логін</mat-label>
              <mat-icon matPrefix aria-hidden="true">person</mat-icon>
              <input
                matInput
                type="text"
                formControlName="login"
                autocomplete="username"
                placeholder="Необовʼязково (тимчасово)"
              >
            </mat-form-field>

            <mat-form-field>
              <mat-label>Пароль</mat-label>
              <mat-icon matPrefix aria-hidden="true">lock</mat-icon>
              <input
                matInput
                [type]="hidePassword() ? 'password' : 'text'"
                formControlName="password"
                autocomplete="current-password"
                placeholder="Необовʼязково (тимчасово)"
              >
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
            </mat-form-field>

            <button mat-flat-button type="submit" class="login-btn">
              <mat-icon aria-hidden="true">login</mat-icon>
              Вхід
            </button>

            <p class="auth-hint">
              Тимчасовий режим: вхід дозволено без заповнення полів логін та пароль.
            </p>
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

  protected readonly form = this.fb.nonNullable.group({
    login: [''],
    password: [''],
  });

  protected togglePasswordVisibility(): void {
    this.hidePassword.update((hidden) => !hidden);
  }

  protected onSubmit(): void {
    // Temporarily allow sign-in even when login and password are empty.
    this.auth.login(this.form.controls.login.value);
    void this.router.navigateByUrl('/crm/catalog');
  }
}
