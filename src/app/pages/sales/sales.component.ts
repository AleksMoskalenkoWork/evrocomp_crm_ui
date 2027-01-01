import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { CrmStoreService } from '../../core/crm-store.service';
import { extractErrorMessage } from '../../core/error-utils';
import { ACTIVE_SALE_STATUSES, SaleOrder, SaleStatus } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { openPrintA5Dialog } from '../../shared/print-a5-dialog.component';
import { SaleDialogComponent } from './sale-dialog.component';

@Component({
  selector: 'app-sales',
  imports: [
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatSelectModule,
    MatTableModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="no-print">
      <div class="page-header">
        <div>
          <h1 class="page-title">Продажі</h1>
          <p class="page-subtitle">
            Оформлення замовлень, контроль оплати та друк товарного чеку (2 × A5 на A4)
          </p>
        </div>
        @if (canCreate()) {
          <button mat-flat-button type="button" (click)="openCreateModal()">
            <mat-icon aria-hidden="true">add</mat-icon>
            Новий продаж
          </button>
        }
      </div>

      @if (loading()) {
        <mat-progress-bar
          mode="indeterminate"
          class="page-progress-bar"
          aria-label="Завантаження продажів"
        />
      }

      @if (error(); as err) {
        <div class="page-error-banner" role="alert">
          <span>{{ err }}</span>
          <button mat-stroked-button type="button" (click)="refreshData()">
            Спробувати ще раз
          </button>
        </div>
      }

      <div class="stats-grid">
        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Активні продажі</div>
            <div class="stat-value primary">{{ activeSales().length }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Очікують оплати</div>
            <div class="stat-value warning">{{ pendingCount() }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Сума активних замовлень</div>
            <div class="stat-value success">{{ totalRevenue() | number: '1.0-0' }} грн</div>
          </mat-card-content>
        </mat-card>
      </div>

      <mat-card appearance="outlined">
        <div class="toolbar">
          <mat-form-field class="toolbar-search" subscriptSizing="dynamic">
            <mat-label>Пошук продажів</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input
              #searchInput
              matInput
              type="search"
              placeholder="Номер, клієнт, телефон або товар..."
              [value]="searchQuery()"
              (input)="searchQuery.set(searchInput.value)"
            />
            @if (searchQuery()) {
              <button
                mat-icon-button
                matSuffix
                type="button"
                aria-label="Очистити пошук"
                (click)="searchQuery.set('')"
              >
                <mat-icon aria-hidden="true">close</mat-icon>
              </button>
            }
          </mat-form-field>

          <mat-form-field class="toolbar-filter" subscriptSizing="dynamic">
            <mat-label>Статус</mat-label>
            <mat-select [value]="selectedStatus()" (valueChange)="selectedStatus.set($event)">
              <mat-option value="">Усі статуси</mat-option>
              @for (st of statuses; track st) {
                <mat-option [value]="st">{{ st }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <div class="toolbar-meta">
            <span>Показано {{ filteredSales().length }} з {{ activeSales().length }}</span>
            @if (hasActiveFilters()) {
              <button mat-button type="button" (click)="resetFilters()">Скинути фільтри</button>
            }
          </div>
        </div>

        <div class="table-wrap">
          <table mat-table [dataSource]="filteredSales()" class="full-width-table">
            <ng-container matColumnDef="number">
              <th mat-header-cell *matHeaderCellDef>№ / Дата</th>
              <td mat-cell *matCellDef="let order">
                <div class="cell-primary">{{ order.number }}</div>
                <div class="cell-muted">{{ order.createdAt | date: 'dd.MM.yyyy HH:mm' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="customer">
              <th mat-header-cell *matHeaderCellDef>Клієнт</th>
              <td mat-cell *matCellDef="let order">
                <div class="cell-primary">{{ order.customerName || '—' }}</div>
                <div class="cell-muted">{{ order.customerPhone || '—' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="items">
              <th mat-header-cell *matHeaderCellDef>Товари</th>
              <td mat-cell *matCellDef="let order">
                @for (item of order.items; track item.productId + '-' + item.sku) {
                  <div class="cell-muted">{{ item.productName }} &times; {{ item.qty }}</div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="payment">
              <th mat-header-cell *matHeaderCellDef>Оплата</th>
              <td mat-cell *matCellDef="let order">
                <mat-chip-set aria-label="Спосіб оплати">
                  <mat-chip highlighted class="chip-neutral">{{ order.paymentMethod }}</mat-chip>
                </mat-chip-set>
              </td>
            </ng-container>

            <ng-container matColumnDef="total">
              <th mat-header-cell *matHeaderCellDef class="text-right">Сума</th>
              <td mat-cell *matCellDef="let order" class="text-right cell-primary">
                {{ order.total | number: '1.0-0' }} грн
                @if (order.discount > 0) {
                  <div class="cell-muted">Знижка: -{{ order.discount | number: '1.0-0' }} грн</div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Статус</th>
              <td mat-cell *matCellDef="let order">
                @if (canEditStatus()) {
                  <mat-form-field class="compact-table-field" subscriptSizing="dynamic">
                    <mat-select
                      [aria-label]="'Статус замовлення ' + order.number"
                      [value]="order.status"
                      (valueChange)="changeStatus(order.id, $event)"
                    >
                      @for (st of statuses; track st) {
                        <mat-option [value]="st">{{ st }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                } @else {
                  <mat-chip-set aria-label="Статус замовлення">
                    <mat-chip highlighted class="chip-neutral">{{ order.status }}</mat-chip>
                  </mat-chip-set>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
              <td mat-cell *matCellDef="let order" class="actions-cell">
                @if (canPrint()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Друк A4 (2 × A5)"
                    [attr.aria-label]="'Друк чеку ' + order.number"
                    (click)="openPrint(order)"
                  >
                    <mat-icon aria-hidden="true">print</mat-icon>
                  </button>
                }
                @if (canArchive()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="В архів"
                    [attr.aria-label]="'Архівувати замовлення ' + order.number"
                    (click)="archiveOrder(order)"
                  >
                    <mat-icon aria-hidden="true">archive</mat-icon>
                  </button>
                }
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns()"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>

            <tr *matNoDataRow>
              <td class="empty-state" [attr.colspan]="displayedColumns().length">
                <div class="empty-state-content">
                  <mat-icon class="empty-state-icon" aria-hidden="true">point_of_sale</mat-icon>
                  @if (loading()) {
                    <span>Завантаження продажів...</span>
                  } @else if (hasActiveFilters()) {
                    <span>Активних продажів за вашим запитом не знайдено.</span>
                    <button mat-stroked-button type="button" (click)="resetFilters()">
                      Скинути фільтри
                    </button>
                  } @else {
                    <span>Активних продажів ще немає.</span>
                    @if (canCreate()) {
                      <button mat-flat-button type="button" (click)="openCreateModal()">
                        <mat-icon aria-hidden="true">add</mat-icon>
                        Новий продаж
                      </button>
                    }
                  }
                </div>
              </td>
            </tr>
          </table>
        </div>
      </mat-card>
    </section>
  `,
})
export class SalesComponent {
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly statuses = ACTIVE_SALE_STATUSES;
  protected readonly loading = this.store.loading;
  protected readonly error = this.store.error;

  protected readonly canCreate = computed(() => this.auth.hasPermission('sales.create'));
  protected readonly canEditStatus = computed(() => this.auth.hasPermission('sales.edit_status'));
  protected readonly canArchive = computed(() => this.auth.hasPermission('sales.archive'));
  protected readonly canPrint = computed(() => this.auth.hasPermission('sales.print'));

  protected readonly displayedColumns = computed<readonly string[]>(() => {
    const cols = ['number', 'customer', 'items', 'payment', 'total', 'status'];
    if (this.canPrint() || this.canArchive()) {
      cols.push('actions');
    }
    return cols;
  });

  protected readonly activeSales = this.store.activeSales;
  protected readonly searchQuery = signal('');
  protected readonly selectedStatus = signal('');
  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.selectedStatus().length > 0,
  );

  protected readonly pendingCount = computed(
    () => this.activeSales().filter((order) => order.status === 'Нове').length,
  );

  protected readonly totalRevenue = computed(() =>
    this.activeSales().reduce((sum, order) => sum + order.total, 0),
  );

  protected readonly filteredSales = computed<readonly SaleOrder[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.selectedStatus();
    return this.activeSales().filter((order) => {
      const matchesStatus = !status || order.status === status;
      const matchesQuery =
        !query ||
        order.number.toLowerCase().includes(query) ||
        order.customerName.toLowerCase().includes(query) ||
        order.customerPhone.toLowerCase().includes(query) ||
        order.items.some((item) => item.productName.toLowerCase().includes(query));
      return matchesStatus && matchesQuery;
    });
  });

  protected refreshData(): void {
    void this.store.loadAll();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('');
  }

  protected async openCreateModal(): Promise<void> {
    const ref = this.dialog.open<SaleDialogComponent, undefined, SaleOrder | null>(
      SaleDialogComponent,
      {
        width: '780px',
        maxWidth: '95vw',
      },
    );
    const created = await firstValueFrom(ref.afterClosed());
    if (created) {
      this.notifications.notify(`Замовлення ${created.number} оформлено`);
      if (this.canPrint()) {
        this.openPrint(created);
      }
    }
  }

  protected async changeStatus(id: string, status: SaleStatus): Promise<void> {
    try {
      await this.store.updateSaleStatus(id, status);
      this.notifications.notify(`Статус замовлення змінено на «${status}»`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося змінити статус замовлення'));
    }
  }

  protected async archiveOrder(order: SaleOrder): Promise<void> {
    try {
      await this.store.archiveSale(order.id);
      this.notifications.notifyWithUndo(`Замовлення ${order.number} перенесено в архів`, () => {
        void this.store.restoreSale(order.id);
      });
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося архівувати замовлення'));
    }
  }

  protected openPrint(order: SaleOrder): void {
    openPrintA5Dialog(this.dialog, { kind: 'sale', order });
  }
}
