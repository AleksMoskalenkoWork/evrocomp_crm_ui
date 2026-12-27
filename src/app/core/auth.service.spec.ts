import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth.service';

const AUTH_STORAGE_KEY = 'evrocomp_crm_user';

describe('AuthService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('defaults to null when nothing is stored', () => {
    const service = TestBed.inject(AuthService);
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('stores trimmed username on login', () => {
    const service = TestBed.inject(AuthService);
    service.login('  Олександр  ');
    expect(service.currentUser()).toBe('Олександр');
    expect(service.isAuthenticated()).toBe(true);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBe('Олександр');
  });

  it('falls back to default administrator name when login is empty', () => {
    const service = TestBed.inject(AuthService);
    service.login('   ');
    expect(service.currentUser()).toBe('Адміністратор');
    expect(service.isAuthenticated()).toBe(true);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBe('Адміністратор');
  });

  it('clears user and localStorage on logout', () => {
    const service = TestBed.inject(AuthService);
    service.login('Менеджер');
    service.logout();
    expect(service.currentUser()).toBeNull();
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });
});
