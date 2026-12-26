import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { CrmStoreService } from '../../core/crm-store.service';
import {
  ACTIVE_SERVICE_STATUSES,
  ServiceOrder,
  ServiceStatus,
} from '../../core/models';
import {
  PrintA5DialogComponent,
  PrintA5DialogData,
} from '../../shared/print-a5-dialog.component';
import { ServiceDialogComponent } from './service-dialog.component';

@Component({
  selector: 'app-service',
  imports: [
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatCardModule,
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
          <h1 class="page-title">Сервіс</h1>
          <p class="page-subtitle">Облік ремонтів, діагностики, статусів та друк квитанцій A5</p>
        </div>
        <button mat-flat-button type="button" (click)="openCreateModal()">
          <mat-icon>add</mat-icon>
          Прийняти в ремонт
        </button>
      </div>

      <div class="stats-grid">
        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Активні заявки</div>
            <div class="stat-value primary">{{ activeServices().length }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Готово до видачі</div>
            <div class="stat-value success">{{ readyCount() }}</div>
          </mat-card-content>
        </mat-card>

        <mat-card appearance="outlined">
          <mat-card-content>
            <div class="stat-label">Запланована вартість</div>
            <div class="stat-value">{{ totalCost() | number: '1.0-0' }} грн</div>
          </mat-card-content>
        </mat-card>
      </div>

      <mat-card appearance="outlined">
        <div class="toolbar">
          <mat-form-field class="toolbar-search" subscriptSizing="dynamic">
            <mat-label>Пошук заявок</mat-label>
            <mat-icon matPrefix aria-hidden="true">search</mat-icon>
            <input
              #searchInput
              matInput
              type="search"
              placeholder="№, клієнт, модель або S/N..."
              [value]="searchQuery()"
              (input)="searchQuery.set(searchInput.value)"
            >
          </mat-form-field>

          <mat-form-field class="toolbar-filter" subscriptSizing="dynamic">
            <mat-label>Статус</mat-label>
            <mat-select
              [value]="selectedStatus()"
              (valueChange)="selectedStatus.set($event)"
            >
              <mat-option value="">Усі статуси</mat-option>
              @for (st of statuses; track st) {
                <mat-option [value]="st">{{ st }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        </div>

        <div class="table-wrap">
          <table mat-table [dataSource]="filteredServices()" class="full-width-table">
            <ng-container matColumnDef="number">
              <th mat-header-cell *matHeaderCellDef>№ / Дата</th>
              <td mat-cell *matCellDef="let srv">
                <div class="cell-primary">{{ srv.number }}</div>
                <div class="cell-muted">{{ srv.createdAt | date: 'dd.MM.yyyy HH:mm' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="customer">
              <th mat-header-cell *matHeaderCellDef>Клієнт</th>
              <td mat-cell *matCellDef="let srv">
                <div class="cell-primary">{{ srv.customerName }}</div>
                <div class="cell-muted">{{ srv.customerPhone }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="device">
              <th mat-header-cell *matHeaderCellDef>Пристрій</th>
              <td mat-cell *matCellDef="let srv">
                <div class="cell-primary">{{ srv.deviceType }} — {{ srv.deviceModel }}</div>
                <div class="cell-muted">S/N: {{ srv.serialNumber || '—' }}</div>
              </td>
            </ng-container>

            <ng-container matColumnDef="issue">
              <th mat-header-cell *matHeaderCellDef>Несправність</th>
              <td mat-cell *matCellDef="let srv">
                <div>{{ srv.issueDescription }}</div>
                @if (srv.technician) {
                  <div class="cell-muted">Майстер: {{ srv.technician }}</div>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="cost">
              <th mat-header-cell *matHeaderCellDef class="text-right">Вартість</th>
              <td mat-cell *matCellDef="let srv" class="text-right cell-primary">
                {{ srv.estimatedCost | number: '1.0-0' }} грн
              </td>
            </ng-container>

            <ng-container matColumnDef="status">
              <th mat-header-cell *matHeaderCellDef>Статус</th>
              <td mat-cell *matCellDef="let srv">
                <mat-form-field class="compact-table-field" subscriptSizing="dynamic">
                  <mat-select
                    [attr.aria-label]="'Статус заявки ' + srv.number"
                    [value]="srv.status"
                    (valueChange)="changeStatus(srv.id, $event)"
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
              <td mat-cell *matCellDef="let srv" class="actions-cell">
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Друк A5"
                  [attr.aria-label]="'Друк квитанції ' + srv.number"
                  (click)="openPrint(srv)"
                >
                  <mat-icon>print</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="Редагувати"
                  [attr.aria-label]="'Редагувати заявку ' + srv.number"
                  (click)="openEditModal(srv)"
                >
                  <mat-icon>edit</mat-icon>
                </button>
                <button
                  mat-icon-button
                  type="button"
                  matTooltip="В архів"
                  [attr.aria-label]="'Архівувати заявку ' + srv.number"
                  (click)="archiveOrder(srv.id)"
                >
                  <mat-icon>archive</mat-icon>
                </button>
              </td>
            </ng-container>

            <tr mat-header-row *matHeaderRowDef="displayedColumns"></tr>
            <tr mat-row *matRowDef="let row; columns: displayedColumns"></tr>

            <tr *matNoDataRow>
              <td class="empty-state" [attr.colspan]="displayedColumns.length">
                Активних сервісних заявок не знайдено.
              </td>
            </tr>
          </table>
        </div>
      </mat-card>
    </section>
  `,
})
export class ServiceComponent {
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);

  protected readonly statuses = ACTIVE_SERVICE_STATUSES;
  protected readonly displayedColumns: readonly string[] = [
    'number',
    'customer',
    'device',
    'issue',
    'cost',
    'status',
    'actions',
  ];

  protected readonly activeServices = this.store.activeServices;
  protected readonly searchQuery = signal('');
  protected readonly selectedStatus = signal('');

  protected readonly readyCount = computed(
    () => this.activeServices().filter((s) => s.status === 'Готово').length,
  );
  protected readonly totalCost = computed(() =>
    this.activeServices().reduce((sum, s) => sum + s.estimatedCost, 0),
  );

  protected readonly filteredServices = computed<readonly ServiceOrder[]>(() => {
    const query = this.searchQuery().trim().toLowerCase();
    const status = this.selectedStatus();
    return this.activeServices().filter((srv) => {
      const matchesStatus = !status || srv.status === status;
      const matchesQuery =
        !query ||
        srv.number.toLowerCase().includes(query) ||
        srv.customerName.toLowerCase().includes(query) ||
        srv.customerPhone.toLowerCase().includes(query) ||
        srv.deviceModel.toLowerCase().includes(query) ||
        srv.serialNumber.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  });

  protected openCreateModal(): void {
    const ref = this.dialog.open<ServiceDialogComponent, ServiceOrder | null, ServiceOrder | null>(
      ServiceDialogComponent,
      {
        data: null,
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

  protected openEditModal(srv: ServiceOrder): void {
    this.dialog.open<ServiceDialogComponent, ServiceOrder | null, ServiceOrder | null>(
      ServiceDialogComponent,
      {
        data: srv,
        width: '780px',
        maxWidth: '95vw',
      },
    );
  }

  protected changeStatus(id: string, status: ServiceStatus): void {
    this.store.updateServiceStatus(id, status);
  }

  protected archiveOrder(id: string): void {
    this.store.updateServiceStatus(id, 'Архів');
  }

  protected openPrint(order: ServiceOrder): void {
    this.dialog.open<PrintA5DialogComponent, PrintA5DialogData>(PrintA5DialogComponent, {
      data: { kind: 'service', order },
      panelClass: 'print-a5-dialog-panel',
      width: '720px',
      maxWidth: '95vw',
    });
  }
}
