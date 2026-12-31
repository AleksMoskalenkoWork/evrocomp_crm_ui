import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenav, MatSidenavContent, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  NavigationEnd,
  Router,
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';
import { filter, map } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { CrmStoreService } from '../../core/crm-store.service';
import { BrandMarkComponent } from '../../shared/brand-mark.component';

@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatListModule,
    MatIconModule,
    MatButtonModule,
    MatDividerModule,
    BrandMarkComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link no-print" href="#main-content">Перейти до основного вмісту</a>
    <mat-sidenav-container class="crm-layout">
      <mat-sidenav
        #sidenav
        class="sidebar no-print"
        [mode]="isMobile() ? 'over' : 'side'"
        [opened]="!isMobile()"
      >
        <div class="sidebar-inner">
          <div class="sidebar-brand">
            <app-brand-mark [size]="34" />
            <span class="sidebar-logo">Єврокомп</span>
            <span class="sidebar-tag">CRM</span>
          </div>

          <mat-divider />

          <nav aria-label="Головна навігація CRM">
            <mat-nav-list>
              @if (canViewDashboard()) {
                <a
                  mat-list-item
                  routerLink="/crm/dashboard"
                  routerLinkActive
                  #dashboardRla="routerLinkActive"
                  [activated]="dashboardRla.isActive"
                  (click)="closeSidenavOnMobile(sidenav)"
                >
                  <mat-icon matListItemIcon aria-hidden="true">dashboard</mat-icon>
                  <span matListItemTitle>Дашборд</span>
                </a>
              }

              @if (canViewCatalog()) {
                <a
                  mat-list-item
                  routerLink="/crm/catalog"
                  routerLinkActive
                  #catalogRla="routerLinkActive"
                  [activated]="catalogRla.isActive"
                  (click)="closeSidenavOnMobile(sidenav)"
                >
                  <mat-icon matListItemIcon aria-hidden="true">inventory_2</mat-icon>
                  <span matListItemTitle>Каталог товарів</span>
                  <span matListItemMeta class="nav-count">{{ productsCount() }}</span>
                </a>
              }

              @if (canViewSales()) {
                <a
                  mat-list-item
                  routerLink="/crm/sales"
                  routerLinkActive
                  #salesRla="routerLinkActive"
                  [activated]="salesRla.isActive"
                  (click)="closeSidenavOnMobile(sidenav)"
                >
                  <mat-icon matListItemIcon aria-hidden="true">point_of_sale</mat-icon>
                  <span matListItemTitle>Продажі</span>
                  <span matListItemMeta class="nav-count">{{ activeSalesCount() }}</span>
                </a>
              }

              @if (canViewService()) {
                <a
                  mat-list-item
                  routerLink="/crm/service"
                  routerLinkActive
                  #serviceRla="routerLinkActive"
                  [activated]="serviceRla.isActive"
                  (click)="closeSidenavOnMobile(sidenav)"
                >
                  <mat-icon matListItemIcon aria-hidden="true">build</mat-icon>
                  <span matListItemTitle>Сервіс</span>
                  <span matListItemMeta class="nav-count">{{ activeServicesCount() }}</span>
                </a>
              }

              @if (canViewArchive()) {
                <a
                  mat-list-item
                  routerLink="/crm/archive"
                  routerLinkActive
                  #archiveRla="routerLinkActive"
                  [activated]="archiveRla.isActive"
                  (click)="closeSidenavOnMobile(sidenav)"
                >
                  <mat-icon matListItemIcon aria-hidden="true">archive</mat-icon>
                  <span matListItemTitle>Архів замовлень</span>
                  <span matListItemMeta class="nav-count">{{ archiveCount() }}</span>
                </a>
              }

              @if (canManageAdmin()) {
                <a
                  mat-list-item
                  routerLink="/crm/admin"
                  routerLinkActive
                  #adminRla="routerLinkActive"
                  [activated]="adminRla.isActive"
                  (click)="closeSidenavOnMobile(sidenav)"
                >
                  <mat-icon matListItemIcon aria-hidden="true">admin_panel_settings</mat-icon>
                  <span matListItemTitle>Панель адміністратора</span>
                </a>
              }
            </mat-nav-list>
          </nav>

          <div class="sidebar-footer">
            <mat-divider />
            <div class="user-info">
              <span class="user-label">{{ roleLabel() || 'Користувач' }}</span>
              <span class="user-name">{{ currentUser() }}</span>
            </div>
            <a
              mat-stroked-button
              routerLink="/crm/account"
              class="footer-btn"
              (click)="closeSidenavOnMobile(sidenav)"
            >
              <mat-icon aria-hidden="true">manage_accounts</mat-icon>
              Мій акаунт
            </a>
            <button mat-stroked-button type="button" class="footer-btn" (click)="logout()">
              <mat-icon aria-hidden="true">logout</mat-icon>
              Вийти
            </button>
          </div>
        </div>
      </mat-sidenav>

      <mat-sidenav-content class="crm-content">
        @if (isMobile()) {
          <mat-toolbar class="mobile-toolbar no-print">
            <button
              mat-icon-button
              type="button"
              aria-label="Відкрити меню навігації"
              (click)="sidenav.toggle()"
            >
              <mat-icon aria-hidden="true">menu</mat-icon>
            </button>
            <app-brand-mark class="mobile-brand-mark" [size]="28" />
            <span class="mobile-title">Єврокомп CRM</span>
          </mat-toolbar>
        }

        <main id="main-content" class="crm-main" tabindex="-1">
          <router-outlet />
        </main>
      </mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styleUrl: './shell.component.scss',
})
export class ShellComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);
  private readonly router = inject(Router);
  private readonly breakpointObserver = inject(BreakpointObserver);
  private readonly sidenavContent = viewChild(MatSidenavContent);

  protected readonly isMobile = toSignal(
    this.breakpointObserver
      .observe('(max-width: 900px)')
      .pipe(map((result) => result.matches)),
    { initialValue: false },
  );

  protected readonly currentUser = this.auth.displayName;
  protected readonly roleLabel = this.auth.roleLabel;
  protected readonly canViewDashboard = computed(
    () => this.auth.hasPermission('sales.view') || this.auth.hasPermission('service.view'),
  );
  protected readonly canViewCatalog = computed(() => this.auth.hasPermission('catalog.view'));
  protected readonly canViewSales = computed(() => this.auth.hasPermission('sales.view'));
  protected readonly canViewService = computed(() => this.auth.hasPermission('service.view'));
  protected readonly canViewArchive = computed(() => this.auth.hasPermission('archive.view'));
  protected readonly canManageAdmin = computed(() => this.auth.hasPermission('admin.manage'));

  protected readonly productsCount = computed(() => this.store.products().length);
  protected readonly activeSalesCount = computed(() => this.store.activeSales().length);
  protected readonly activeServicesCount = computed(() => this.store.activeServices().length);
  protected readonly archiveCount = computed(
    () => this.store.archivedSales().length + this.store.archivedServices().length,
  );

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.sidenavContent()?.scrollTo({ top: 0, left: 0 });
      });
  }

  ngOnInit(): void {
    void this.store.loadAll();
  }

  protected closeSidenavOnMobile(sidenav: MatSidenav): void {
    if (this.isMobile()) {
      void sidenav.close();
    }
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    this.store.clear();
    await this.router.navigateByUrl('/');
  }
}
