import { Injectable, computed, signal } from '@angular/core';

const AUTH_STORAGE_KEY = 'evrocomp_crm_user';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly _currentUser = signal<string | null>(this.readStoredUser());

  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed<boolean>(() => this._currentUser() !== null);

  login(username?: string): void {
    const trimmed = username?.trim();
    const resolvedUser = trimmed ? trimmed : 'Адміністратор';
    this._currentUser.set(resolvedUser);
    this.writeStoredUser(resolvedUser);
  }

  logout(): void {
    this._currentUser.set(null);
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }

  private readStoredUser(): string | null {
    try {
      return localStorage.getItem(AUTH_STORAGE_KEY);
    } catch {
      return null;
    }
  }

  private writeStoredUser(user: string): void {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, user);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }
}
