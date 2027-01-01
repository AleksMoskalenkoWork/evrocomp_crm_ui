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
import { ACTIVE_SERVICE_STATUSES, ServiceOrder, ServiceStatus } from '../../core/models';
import { NotificationService } from '../../core/notification.service';
import { openPrintA5Dialog } from '../../shared/print-a5-dialog.component';
import { ServiceDialogComponent, ServiceDialogResult } from './service-dialog.component';

@Component({
  selector: 'app-service',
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
          <h1 class="page-title">Сервіс</h1>
          <p class="page-subtitle">
            Облік ремонтів, діагностики, статусів та друк квитанцій (2 × A5 на A4)
          </p>
        </div>
        @if (canCreate()) {
          <button mat-flat-button type="button" (click)="openCreateModal()">
            <mat-icon aria-hidden="true">add</mat-icon>
            Прийняти в ремонт
          </button>
        }
      </div>

      @if (loading()) {
        <mat-progress-bar
          mode="indeterminate"
          class="page-progress-bar"
          aria-label="Завантаження сервісних заявок"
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
            <span>Показано {{ filteredServices().length }} з {{ activeServices().length }}</span>
            @if (hasActiveFilters()) {
              <button mat-button type="button" (click)="resetFilters()">Скинути фільтри</button>
            }
          </div>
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
                @if (canEdit()) {
                  <mat-form-field class="compact-table-field" subscriptSizing="dynamic">
                    <mat-select
                      [aria-label]="'Статус заявки ' + srv.number"
                      [value]="srv.status"
                      (valueChange)="changeStatus(srv.id, $event)"
                    >
                      @for (st of statuses; track st) {
                        <mat-option [value]="st">{{ st }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                } @else {
                  <mat-chip-set aria-label="Статус заявки">
                    <mat-chip highlighted class="chip-neutral">{{ srv.status }}</mat-chip>
                  </mat-chip-set>
                }
              </td>
            </ng-container>

            <ng-container matColumnDef="actions">
              <th mat-header-cell *matHeaderCellDef class="text-right">Дії</th>
              <td mat-cell *matCellDef="let srv" class="actions-cell">
                @if (canPrint()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Друк A4 (2 × A5)"
                    [attr.aria-label]="'Друк квитанції ' + srv.number"
                    (click)="openPrint(srv)"
                  >
                    <mat-icon aria-hidden="true">print</mat-icon>
                  </button>
                }
                @if (canEdit()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="Редагувати"
                    [attr.aria-label]="'Редагувати заявку ' + srv.number"
                    (click)="openEditModal(srv)"
                  >
                    <mat-icon aria-hidden="true">edit</mat-icon>
                  </button>
                }
                @if (canArchive()) {
                  <button
                    mat-icon-button
                    type="button"
                    matTooltip="В архів"
                    [attr.aria-label]="'Архівувати заявку ' + srv.number"
                    (click)="archiveOrder(srv)"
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
                  <mat-icon class="empty-state-icon" aria-hidden="true">build</mat-icon>
                  @if (loading()) {
                    <span>Завантаження сервісних заявок...</span>
                  } @else if (hasActiveFilters()) {
                    <span>Активних сервісних заявок за вашим запитом не знайдено.</span>
                    <button mat-stroked-button type="button" (click)="resetFilters()">
                      Скинути фільтри
                    </button>
                  } @else {
                    <span>Активних сервісних заявок ще немає.</span>
                    @if (canCreate()) {
                      <button mat-flat-button type="button" (click)="openCreateModal()">
                        <mat-icon aria-hidden="true">add</mat-icon>
                        Прийняти в ремонт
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
export class ServiceComponent {
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);
  private readonly dialog = inject(MatDialog);
  private readonly notifications = inject(NotificationService);

  protected readonly statuses = ACTIVE_SERVICE_STATUSES;
  protected readonly loading = this.store.loading;
  protected readonly error = this.store.error;

  protected readonly canCreate = computed(() => this.auth.hasPermission('service.create'));
  protected readonly canEdit = computed(() => this.auth.hasPermission('service.edit'));
  protected readonly canArchive = computed(() => this.auth.hasPermission('service.archive'));
  protected readonly canPrint = computed(() => this.auth.hasPermission('service.print'));

  protected readonly displayedColumns = computed<readonly string[]>(() => {
    const cols = ['number', 'customer', 'device', 'issue', 'cost', 'status'];
    if (this.canPrint() || this.canEdit() || this.canArchive()) {
      cols.push('actions');
    }
    return cols;
  });

  protected readonly activeServices = this.store.activeServices;
  protected readonly searchQuery = signal('');
  protected readonly selectedStatus = signal('');
  protected readonly hasActiveFilters = computed(
    () => this.searchQuery().trim().length > 0 || this.selectedStatus().length > 0,
  );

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

  protected refreshData(): void {
    void this.store.loadAll();
  }

  protected resetFilters(): void {
    this.searchQuery.set('');
    this.selectedStatus.set('');
  }

  protected async openCreateModal(): Promise<void> {
    const ref = this.dialog.open<
      ServiceDialogComponent,
      ServiceOrder | null,
      ServiceDialogResult | null
    >(ServiceDialogComponent, {
      data: null,
      width: '780px',
      maxWidth: '95vw',
    });
    const result = await firstValueFrom(ref.afterClosed());
    if (result?.action === 'created') {
      this.notifications.notify(`Заявку ${result.order.number} створено`);
      if (this.canPrint()) {
        this.openPrint(result.order);
      }
    }
  }

  protected async openEditModal(srv: ServiceOrder): Promise<void> {
    const ref = this.dialog.open<
      ServiceDialogComponent,
      ServiceOrder | null,
      ServiceDialogResult | null
    >(ServiceDialogComponent, {
      data: srv,
      width: '780px',
      maxWidth: '95vw',
    });
    const result = await firstValueFrom(ref.afterClosed());
    if (result?.action === 'updated') {
      this.notifications.notify(`Заявку ${result.order.number} оновлено`);
    }
  }

  protected async changeStatus(id: string, status: ServiceStatus): Promise<void> {
    try {
      await this.store.updateServiceStatus(id, status);
      this.notifications.notify(`Статус заявки змінено на «${status}»`);
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося змінити статус заявки'));
    }
  }

  protected async archiveOrder(srv: ServiceOrder): Promise<void> {
    try {
      await this.store.archiveService(srv.id);
      this.notifications.notifyWithUndo(`Заявку ${srv.number} перенесено в архів`, () => {
        void this.store.restoreService(srv.id);
      });
    } catch (err: unknown) {
      this.notifications.notify(extractErrorMessage(err, 'Не вдалося архівувати заявку'));
    }
  }

  protected openPrint(order: ServiceOrder): void {
    openPrintA5Dialog(this.dialog, { kind: 'service', order });
  }
}
