import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { CrmStoreService } from '../../core/crm-store.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="crm-layout">
      <aside class="sidebar no-print" aria-label="Головна навігація CRM">
        <div class="sidebar-brand">
          <span class="sidebar-logo">Єврокомп</span>
          <span class="sidebar-tag">CRM</span>
        </div>

        <nav class="sidebar-nav">
          <a routerLink="/crm/catalog" routerLinkActive="active" class="nav-link">
            <span>Каталог товарів</span>
            <span class="nav-count">{{ productsCount() }}</span>
          </a>
          <a routerLink="/crm/sales" routerLinkActive="active" class="nav-link">
            <span>Продажі</span>
            <span class="nav-count">{{ activeSalesCount() }}</span>
          </a>
          <a routerLink="/crm/service" routerLinkActive="active" class="nav-link">
            <span>Сервіс</span>
            <span class="nav-count">{{ activeServicesCount() }}</span>
          </a>
          <a routerLink="/crm/archive" routerLinkActive="active" class="nav-link">
            <span>Архів замовлень</span>
            <span class="nav-count">{{ archiveCount() }}</span>
          </a>
        </nav>

        <div class="sidebar-footer">
          <div class="user-info">
            <span class="user-label">Користувач</span>
            <span class="user-name">{{ currentUser() }}</span>
          </div>
          <button type="button" class="btn btn-secondary btn-sm logout-btn" (click)="logout()">
            Вийти
          </button>
        </div>
      </aside>

      <main class="crm-main">
        <router-outlet></router-outlet>
      </main>
    </div>
  `,
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);
  private readonly router = inject(Router);

  protected readonly currentUser = computed(() => this.auth.currentUser() ?? 'Адміністратор');
  protected readonly productsCount = computed(() => this.store.products().length);
  protected readonly activeSalesCount = computed(() => this.store.activeSales().length);
  protected readonly activeServicesCount = computed(() => this.store.activeServices().length);
  protected readonly archiveCount = computed(
    () => this.store.archivedSales().length + this.store.archivedServices().length,
  );

  protected logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
