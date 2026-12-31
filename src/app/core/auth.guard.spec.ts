import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { vi } from 'vitest';
import { anyPermissionGuard, authGuard, guestGuard, permissionGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { PermissionKey } from './permissions';

const mockRoute = new ActivatedRouteSnapshot();
const mockState: RouterStateSnapshot = { url: '/crm/catalog', root: mockRoute };

describe('auth guards', () => {
  function setupAuth(options: { authenticated: boolean; perms?: PermissionKey[] }) {
    const permSet = new Set<PermissionKey>(options.perms ?? []);
    const authStub = {
      waitUntilInitialized: vi.fn(async () => undefined),
      isAuthenticated: () => options.authenticated,
      hasPermission: (p: PermissionKey) => permSet.has(p),
      firstAllowedRoute: () => (permSet.has('sales.view') ? '/crm/sales' : '/crm/account'),
    };
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authStub }],
    });
  }

  it('redirects unauthenticated users to root login route', async () => {
    setupAuth({ authenticated: false });
    const router = TestBed.inject(Router);
    const result = await TestBed.runInInjectionContext(() => authGuard(mockRoute, mockState));

    expect(result).toBeInstanceOf(UrlTree);
    if (result instanceof UrlTree) {
      expect(router.serializeUrl(result)).toBe('/');
    }
  });

  it('allows authenticated users through authGuard and redirects them away from guestGuard', async () => {
    setupAuth({ authenticated: true, perms: ['sales.view'] });
    const router = TestBed.inject(Router);

    const authResult = await TestBed.runInInjectionContext(() => authGuard(mockRoute, mockState));
    expect(authResult).toBe(true);

    const guestResult = await TestBed.runInInjectionContext(() => guestGuard(mockRoute, mockState));
    expect(guestResult).toBeInstanceOf(UrlTree);
    if (guestResult instanceof UrlTree) {
      expect(router.serializeUrl(guestResult)).toBe('/crm/sales');
    }
  });

  it('enforces module permissions in permissionGuard', async () => {
    setupAuth({ authenticated: true, perms: ['sales.view'] });
    const router = TestBed.inject(Router);

    const allowed = await TestBed.runInInjectionContext(() =>
      permissionGuard('sales.view')(mockRoute, mockState),
    );
    expect(allowed).toBe(true);

    const denied = await TestBed.runInInjectionContext(() =>
      permissionGuard('admin.manage')(mockRoute, mockState),
    );
    expect(denied).toBeInstanceOf(UrlTree);
    if (denied instanceof UrlTree) {
      expect(router.serializeUrl(denied)).toBe('/crm/sales');
    }
  });

  it('allows access in anyPermissionGuard when at least one permission is granted', async () => {
    setupAuth({ authenticated: true, perms: ['service.view'] });

    const allowed = await TestBed.runInInjectionContext(() =>
      anyPermissionGuard(['sales.view', 'service.view'])(mockRoute, mockState),
    );
    expect(allowed).toBe(true);
  });

  it('redirects in anyPermissionGuard when no permission matches or user is unauthenticated', async () => {
    setupAuth({ authenticated: true, perms: ['catalog.view'] });
    const router = TestBed.inject(Router);

    const denied = await TestBed.runInInjectionContext(() =>
      anyPermissionGuard(['sales.view', 'service.view'])(mockRoute, mockState),
    );
    expect(denied).toBeInstanceOf(UrlTree);
    if (denied instanceof UrlTree) {
      expect(router.serializeUrl(denied)).toBe('/crm/account');
    }
  });

  it('redirects unauthenticated users to login in anyPermissionGuard', async () => {
    setupAuth({ authenticated: false });
    const router = TestBed.inject(Router);

    const denied = await TestBed.runInInjectionContext(() =>
      anyPermissionGuard(['sales.view', 'service.view'])(mockRoute, mockState),
    );
    expect(denied).toBeInstanceOf(UrlTree);
    if (denied instanceof UrlTree) {
      expect(router.serializeUrl(denied)).toBe('/');
    }
  });
});
