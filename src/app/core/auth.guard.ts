import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { PermissionKey } from './permissions';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.waitUntilInitialized();
  return auth.isAuthenticated() ? true : router.createUrlTree(['/']);
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.waitUntilInitialized();
  return auth.isAuthenticated() ? router.createUrlTree([auth.firstAllowedRoute()]) : true;
};

export const defaultCrmRedirectGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.waitUntilInitialized();
  return auth.isAuthenticated()
    ? router.createUrlTree([auth.firstAllowedRoute()])
    : router.createUrlTree(['/']);
};

export function permissionGuard(permission: PermissionKey): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.waitUntilInitialized();
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/']);
    }
    if (auth.hasPermission(permission)) {
      return true;
    }
    return router.createUrlTree([auth.firstAllowedRoute()]);
  };
}

export function anyPermissionGuard(permissions: readonly PermissionKey[]): CanActivateFn {
  return async () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    await auth.waitUntilInitialized();
    if (!auth.isAuthenticated()) {
      return router.createUrlTree(['/']);
    }
    if (permissions.some((permission) => auth.hasPermission(permission))) {
      return true;
    }
    return router.createUrlTree([auth.firstAllowedRoute()]);
  };
}
