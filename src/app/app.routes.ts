import { Routes } from '@angular/router';
import {
  anyPermissionGuard,
  authGuard,
  defaultCrmRedirectGuard,
  guestGuard,
  permissionGuard,
} from './core/auth.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'login',
    redirectTo: '',
    pathMatch: 'full',
  },
  {
    path: 'crm',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        canActivate: [defaultCrmRedirectGuard],
        children: [],
      },
      {
        path: 'dashboard',
        canActivate: [anyPermissionGuard(['sales.view', 'service.view'])],
        loadComponent: () =>
          import('./pages/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'catalog',
        canActivate: [permissionGuard('catalog.view')],
        loadComponent: () =>
          import('./pages/catalog/catalog.component').then((m) => m.CatalogComponent),
      },
      {
        path: 'sales',
        canActivate: [permissionGuard('sales.view')],
        loadComponent: () =>
          import('./pages/sales/sales.component').then((m) => m.SalesComponent),
      },
      {
        path: 'service',
        canActivate: [permissionGuard('service.view')],
        loadComponent: () =>
          import('./pages/service/service.component').then((m) => m.ServiceComponent),
      },
      {
        path: 'archive',
        canActivate: [permissionGuard('archive.view')],
        loadComponent: () =>
          import('./pages/archive/archive.component').then((m) => m.ArchiveComponent),
      },
      {
        path: 'admin',
        canActivate: [permissionGuard('admin.manage')],
        loadComponent: () =>
          import('./pages/admin/admin.component').then((m) => m.AdminComponent),
      },
      {
        path: 'account',
        loadComponent: () =>
          import('./pages/account/account.component').then((m) => m.AccountComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
