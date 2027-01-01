import { DatePipe, DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { MatTooltipModule } from '@angular/material/tooltip';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth.service';
import { CrmStoreService } from '../../core/crm-store.service';
import { extractErrorMessage } from '../../core/error-utils';
import { SaleOrder, ServiceOrder } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { ConfirmDialogComponent, ConfirmDialogData } from '../../shared/confirm-dialog.component';
import { PrintA5DialogData, openPrintA5Dialog } from '../../shared/print-a5-dialog.component';

type ArchiveFilter = 'all' | 'sale' | 'service';

interface ArchiveRowBase {
  readonly id: string;
  readonly number: string;
  readonly createdAt: string;
  readonly customerName: string;
  readonly customerPhone: string;
  readonly summary: string;
  readonly amount: number;
}

interface ArchiveSaleRow extends ArchiveRowBase {
  readonly kind: 'sale';
  readonly order: SaleOrder;
}

interface ArchiveServiceRow extends ArchiveRowBase {
  readonly kind: 'service';
  readonly order: ServiceOrder;
}

type ArchiveRow = ArchiveSaleRow | ArchiveServiceRow;

@Component({
  selector: 'app-archive',
  imports: [
    DatePipe,
    DecimalPipe,
    NgTemplateOutlet,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatTableModule,
    MatTabsModule,
    MatTooltipModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="no-print">
      <div class="page-header">
        <div>
          <h1 class="page-title">Архів замовлень</h1>
          <p class="page-subtitle">
            Історія завершених продажів та сервісних заявок із можливістю повторного друку (2 × A5
            на A4)
          </p>
        </div>
      </div>

      @if (loading()) {
        <mat-progress-bar
          mode="indeterminate"
          class="page-progress-bar"
          aria-label="Завантаження архіву"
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
            <div class="stat-label">Усього в архіві</div>
            <div class="stat-value primary">{{ allRows().length }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Архів продажів</div>
            <div class="stat-value">{{ archivedSales().length }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Архів сервісу</div>
            <div class="stat-value">{{ archivedServices().length }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Загальна сума архіву</div>
            <div class="stat-value success">{{ totalArchiveSum() | number: '1.0-0' }} грн</div>
          </mat-card-content>
        </mat-card>
      </div>

      <mat-card appearance="outlined">
        <div class="toolbar">
          <mat-form-field class="toolbar-search" subscriptSizing="dynamic">
            <mat-label>Пошук в архіві</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input
              #searchInput
              matInput
              type="search"
              placeholder="№, клієнт, телефон або опис..."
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

          <div class="toolbar-meta">
            <span>Показано {{ filteredRows().length }} з {{ allRows().length }}</span>
            @if (hasActiveFilters()) {
              <button mat-button type="button" (click)="resetFilters()">Скинути фільтри</button>
            }
          </div>
        </div>

        <mat-tab-group
          [selectedIndex]="selectedTabIndex()"
          (selectedIndexChange)="onTabChange($event)"
        >
          <mat-tab [label]="'Усі (' + allRows().length + ')'">
            <ng-container *ngTemplateOutlet="archiveTable" />
          </mat-tab>
          <mat-tab [label]="'Продажі (' + archivedSales().length + ')'">
            <ng-container *ngTemplateOutlet="archiveTable" />
          </mat-tab>
          <mat-tab [label]="'Сервіс (' + archivedServices().length + ')'">
            <ng-container *ngTemplateOutlet="archiveTable" />
          </mat-tab>
        </mat-tab-group>
      </mat-card>
    </section>

    <ng-template #archiveTable>
      <div class="table-wrap">
        <table mat-table [dataSource]="filteredRows()" class="full-width-table">
          <ng-container matColumnDef="kind">
            <th mat-header-cell *matHeaderCellDef>Тип</th>
            <td mat-cell *matCellDef="let row">
              <mat-chip-set aria-label="Тип запису">
                <mat-chip
                  highlighted
                  [class.chip-info]="row.kind === 'sale'"
                  [class.chip-warning]="row.kind === 'service'"
                >
                  {{ row.kind === 'sale' ? 'Продаж' : 'Сервіс' }}
                </mat-chip>
              </mat-chip-set>
            </td>
          </ng-container>

          <ng-container matColumnDef="number">
            <th mat-header-cell *matHeaderCellDef>№ / Дата</th>
            <td mat-cell *matCellDef="let row">
              <div class="cell-primary">{{ row.number }}</div>
              <div class="cell-muted">{{ row.createdAt | date: 'dd.MM.yyyy HH:mm' }}</div>
            </td>
          </ng-container>

          <ng-container matColumnDef="customer">
            <th mat-header-cell *matHeaderCellDef>Клієнт</th>
            <td mat-cell *matCellDef="let row">
              <div class="cell-primary">{{ row.customerName || '—' }}</div>
              <div class="cell-muted">{{ row.customerPhone || '—' }}</div>
            </td>
          </ng-container>

          <ng-container matColumnDef="summary">
            <th mat-header-cell *matHeaderCellDef>Опис замовлення</th>
            <td mat-cell *matCellDef="let row">{{ row.summary }}</td>
          </ng-container>

          <ng-container matColumnDef="amount">
            <th mat-header-cell *matHeaderCellDef class="text-right">Сума</th>
            <td mat-cell *matCellDef="let row" class="text-right cell-primary">
              {{ row.amount | number: '1.0-0' }} грн
            </td>
          </ng-container>

          <ng-container matColumnDef="actions">
            <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
            <td mat-cell *matCellDef="let row" class="actions-cell">
              @if (canPrint()) {
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Друк A4 (2 × A5)"
                  [attr.aria-label]="'Друк документа ' + row.number"
                  (click)="openPrint(row)"
                >
                  <mat-icon aria-hidden="true">print</mat-icon>
                </button>
              }
              @if (canRestore()) {
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Відновити"
                  [attr.aria-label]="'Відновити ' + row.number"
                  (click)="restore(row)"
                >
                  <mat-icon aria-hidden="true">restore</mat-icon>
                </button>
              }
              @if (canDelete()) {
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Видалити"
                  [attr.aria-label]="'Видалити ' + row.number"
                  (click)="remove(row)"
                >
                  <mat-icon aria-hidden="true">delete</mat-icon>
                </button>
              }
            </td>
          </ng-container>

          <tr mat-header-row *matHeaderRowDef="displayedColumns()"></tr>
          <tr mat-row *matRowDef="let row; columns: displayedColumns()"></tr>

          <tr *matNoDataRow>
            <td class="empty-state" [attr.colspan]="displayedColumns().length">
              <div class="empty-state-content">
                <mat-icon class="empty-state-icon" aria-hidden="true">archive</mat-icon>
                @if (loading()) {
                  <span>Завантаження архіву...</span>
                } @else if (hasActiveFilters()) {
                  <span>Записів в архіві за вашим запитом не знайдено.</span>
                  <button mat-stroked-button type="button" (click)="resetFilters()">
                    Скинути фільтри
                  </button>
                } @else {
                  <span>В архіві ще немає записів.</span>
                }
              </div>
            </td>
          </tr>
        </table>
      </div>
    </ng-template>
  `,
})
export class ArchiveComponent {
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly loading = this.store.loading;
  protected readonly error = this.store.error;
  protected readonly canPrint = computed(() => this.auth.hasPermission('archive.print'));
  protected readonly canRestore = computed(() => this.auth.hasPermission('archive.restore'));
  protected readonly canDelete = computed(() => this.auth.hasPermission('archive.delete'));

  protected readonly displayedColumns = computed<readonly string[]>(() => {
    const cols = ['kind', 'number', 'customer', 'summary', 'amount'];
    if (this.canPrint() || this.canRestore() || this.canDelete()) {
      cols.push('actions');
    }
    return cols;
  });

  protected readonly archivedSales = this.store.archivedSales;
  protected readonly archivedServices = this.store.archivedServices;

  protected readonly filter = signal<ArchiveFilter>('all');
  protected readonly searchQuery = signal('');
  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.filter() !== 'all',
  );

  protected readonly selectedTabIndex = computed<number>(() => {
    const current = this.filter();
    if (current === 'sale') return 1;
    if (current === 'service') return 2;
    return 0;
  });

  protected readonly allRows = computed<readonly ArchiveRow[]>(() => {
    const saleRows: readonly ArchiveSaleRow[] = this.archivedSales().map((order) => ({
      id: order.id,
      kind: 'sale',
      number: order.number,
      createdAt: order.createdAt,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      summary: order.items.map((i) => `${i.productName} ×${i.qty}`).join(', '),
      amount: order.total,
      order,
    }));

    const serviceRows: readonly ArchiveServiceRow[] = this.archivedServices().map((order) => ({
      id: order.id,
      kind: 'service',
      number: order.number,
      createdAt: order.createdAt,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      summary: `${order.deviceType} ${order.deviceModel} — ${order.issueDescription}`,
      amount: order.estimatedCost,
      order,
    }));

    return [...saleRows, ...serviceRows].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  });

  protected readonly filteredRows = computed<readonly ArchiveRow[]>(() => {
    const kindFilter = this.filter();
    const query = this.searchQuery().trim().toLowerCase();
    return this.allRows().filter((row) => {
      const matchesKind = kindFilter === 'all' || row.kind === kindFilter;
      const matchesQuery =
        !query ||
        row.number.toLowerCase().includes(query) ||
        row.customerName.toLowerCase().includes(query) ||
        row.customerPhone.toLowerCase().includes(query) ||
        row.summary.toLowerCase().includes(query);
      return matchesKind && matchesQuery;
    });
  });

  protected readonly totalArchiveSum = computed(() =>
    this.allRows().reduce((sum, row) => sum + row.amount, 0),
  );

  protected refreshData(): void {
    void this.store.loadAll();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.filter.set('all');
  }

  protected onTabChange(index: number): void {
    if (index === 1) {
      this.filter.set('sale');
    } else if (index === 2) {
      this.filter.set('service');
    } else {
      this.filter.set('all');
    }
  }

  protected openPrint(row: ArchiveRow): void {
    const data: PrintA5DialogData =
      row.kind === 'sale'
        ? { kind: 'sale', order: row.order }
        : { kind: 'service', order: row.order };

    openPrintA5Dialog(this.dialog, data);
  }

  protected async restore(row: ArchiveRow): Promise<void> {
    try {
      if (row.kind === 'sale') {
        const restored = await this.store.restoreSale(row.id);
        if (restored) {
          this.notifications.notify(
            `Замовлення ${row.number} відновлено зі статусом «${restored.status}»`,
          );
        }
      } else {
        const restored = await this.store.restoreService(row.id);
        if (restored) {
          this.notifications.notify(
            `Заявку ${row.number} відновлено зі статусом «${restored.status}»`,
          );
        }
      }
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося відновити запис'));
    }
  }

  protected async remove(row: ArchiveRow): Promise<void> {
    const customerPart = row.customerName ? ` (${row.customerName})` : '';
    const ref = this.dialog.open<ConfirmDialogComponent, ConfirmDialogData, boolean>(
      ConfirmDialogComponent,
      {
        data: {
          title: 'Видалити запис з архіву?',
          message: `Запис ${row.number}${customerPart} буде видалено без можливості відновлення.`,
          confirmLabel: 'Видалити',
          destructive: true,
        },
        width: '440px',
        maxWidth: '95vw',
      },
    );
    const confirmed = await firstValueFrom(ref.afterClosed());
    if (!confirmed) {
      return;
    }
    try {
      if (row.kind === 'sale') {
        await this.store.deleteSale(row.id);
      } else {
        await this.store.deleteService(row.id);
      }
      this.notifications.notify(`Запис ${row.number} видалено з архіву`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося видалити запис з архіву'));
    }
  }
}
