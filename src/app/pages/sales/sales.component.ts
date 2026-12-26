import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CrmStoreService } from '../../core/crm-store.service';
import { ACTIVE_SALE_STATUSES, SaleOrder, SaleStatus } from '../../core/models';
import {
  PrintA5DialogComponent,
  PrintA5DialogData,
} from '../../shared/print-a5-dialog.component';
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
          <p class="page-subtitle">Оформлення замовлень, контроль оплати та друк товарного чеку A5</p>
        </div>
        <button mat-flat-button type="button" (click)="openCreateModal()">
          <mat-icon>add</mat-icon>
          Новий продаж
        </button>
      </div>

      <div class="stats-grid">
        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Активні продажі</div>
            <div class="stat-value primary">{{ activeSales().length }}</div>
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
            >
          </mat-form-field>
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
                <div class="cell-primary">{{ order.customerName }}</div>
                <div class="cell-muted">{{ order.customerPhone || '—' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="items">
              <th mat-header-cell *matHeaderCellDef>Товари</th>
              <td mat-cell *matCellDef="let order">
                @for (item of order.items; track item.productId) {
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
                <mat-form-field class="compact-table-field" subscriptSizing="dynamic">
                  <mat-select
                    [attr.aria-label]="'Статус замовлення ' + order.number"
                    [value]="order.status"
                    (valueChange)="changeStatus(order.id, $event)"
                  >
                    @for (st of statuses; track st) {
                      <mat-option [value]="st">{{ st }}</mat-option>
                    }
                  </mat-select>
                </mat-form-field>
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
              <td mat-cell *matCellDef="let order" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Друк A5"
                  [attr.aria-label]="'Друк чеку ' + order.number"
                  (click)="openPrint(order)"
                >
                  <mat-icon>print</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="В архів"
                  [attr.aria-label]="'Архівувати замовлення ' + order.number"
                  (click)="archiveOrder(order.id)"
                >
                  <mat-icon>archive</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>

            <tr *matNoDataRow>
              <td class="empty-state" [attr.colspan]="displayedColumns.length">
                Активних продажів не знайдено.
              </td>
            </tr>
          </table>
        </div>
      </mat-card>
    </section>
  `,
})
export class SalesComponent {
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);

  protected readonly statuses = ACTIVE_SALE_STATUSES;
  protected readonly displayedColumns: readonly string[] = [
    'number',
    'customer',
    'items',
    'payment',
    'total',
    'status',
    'actions',
  ];

  protected readonly activeSales = this.store.activeSales;
  protected readonly searchQuery = signal('');

  protected readonly totalRevenue = computed(() =>
    this.activeSales().reduce((sum, order) => sum + order.total, 0),
  );

  protected readonly filteredSales = computed<readonly SaleOrder[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    if (!query) return this.activeSales();
    return this.activeSales().filter(
      (order) =>
        order.number.toLowerCase().includes(query) ||
        order.customerName.toLowerCase().includes(query) ||
        order.customerPhone.toLowerCase().includes(query) ||
        order.items.some((item) => item.productName.toLowerCase().includes(query)),
    );
  });

  protected openCreateModal(): void {
    const ref = this.dialog.open<SaleDialogComponent, undefined, SaleOrder | null>(
      SaleDialogComponent,
      {
        width: '780px',
        maxWidth: '95vw',
      },
    );
    ref.afterClosed().subscribe((created) => {
      if (created) {
        this.openPrint(created);
      }
    });
  }

  protected changeStatus(id: string, status: SaleStatus): void {
    this.store.updateSaleStatus(id, status);
  }

  protected archiveOrder(id: string): void {
    this.store.updateSaleStatus(id, 'Архів');
  }

  protected openPrint(order: SaleOrder): void {
    this.dialog.open<PrintA5DialogComponent, PrintA5DialogData>(PrintA5DialogComponent, {
      data: { kind: 'sale', order },
      panelClass: 'print-a5-dialog-panel',
      width: '720px',
      maxWidth: '95vw',
    });
  }
}
