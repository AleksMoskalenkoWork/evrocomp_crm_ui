import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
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
    loadComponent: () =>
      import('./pages/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: '',
        redirectTo: 'catalog',
        pathMatch: 'full',
      },
      {
        path: 'catalog',
        loadComponent: () =>
          import('./pages/catalog/catalog.component').then((m) => m.CatalogComponent),
      },
      {
        path: 'sales',
        loadComponent: () =>
          import('./pages/sales/sales.component').then((m) => m.SalesComponent),
      },
      {
        path: 'service',
        loadComponent: () =>
          import('./pages/service/service.component').then((m) => m.ServiceComponent),
      },
      {
        path: 'archive',
        loadComponent: () =>
          import('./pages/archive/archive.component').then((m) => m.ArchiveComponent),
      },
    ],
  },
  {
    path: '**',
    redirectTo: '',
  },
];
