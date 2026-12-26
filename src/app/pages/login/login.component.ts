import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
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

      <form class="auth-block" [formGroup]="form" (ngSubmit)="onSubmit()">
        <div class="field">
          <label for="login">Логін</label>
          <input
            id="login"
            type="text"
            formControlName="login"
            autocomplete="username"
            placeholder="Необовʼязково (тимчасово)"
          >
        </div>

        <div class="field">
          <label for="password">Пароль</label>
          <input
            id="password"
            type="password"
            formControlName="password"
            autocomplete="current-password"
            placeholder="Необовʼязково (тимчасово)"
          >
        </div>

        <button type="submit" class="btn btn-primary login-btn">
          Вхід
        </button>

        <p class="auth-hint">
          Тимчасовий режим: вхід дозволено без заповнення полів логін та пароль.
        </p>
      </form>
    </main>
  `,
  styleUrl: './login.component.scss',
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = this.fb.nonNullable.group({
    login: [''],
    password: [''],
  });

  protected onSubmit(): void {
    // Temporarily allow sign-in even when login and password are empty.
    this.auth.login(this.form.controls.login.value);
    void this.router.navigateByUrl('/crm/catalog');
  }
}
