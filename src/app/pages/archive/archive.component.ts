import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { CrmStoreService } from '../../core/crm-store.service';
import { SaleOrder, ServiceOrder } from '../../core/models';
import { PrintA5ModalComponent } from '../../shared/print-a5-modal.component';

type ArchiveFilter = 'all' | 'sale' | 'service';

interface ArchiveRow {
  id: string;
  kind: 'sale' | 'service';
  number: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  summary: string;
  amount: number;
  sale?: SaleOrder;
  service?: ServiceOrder;
}

@Component({
  selector: 'app-archive',
  imports: [DatePipe, DecimalPipe, PrintA5ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="no-print">
      <div class="page-header">
        <div>
          <h1 class="page-title">Архів замовлень</h1>
          <p class="page-subtitle">Історія завершених продажів та сервісних заявок із можливістю повторного друку A5</p>
        </div>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Усього в архіві</div>
          <div class="stat-value primary">{{ allRows().length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Архів продажів</div>
          <div class="stat-value">{{ archivedSales().length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Архів сервісу</div>
          <div class="stat-value">{{ archivedServices().length }}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Загальна сума архіву</div>
          <div class="stat-value success">{{ totalArchiveSum() | number: '1.0-0' }} грн</div>
        </div>
      </div>

      <div class="crm-card">
        <div class="toolbar">
          <div class="filter-tabs" role="tablist" aria-label="Фільтр типу архіву">
            <button
              type="button"
              role="tab"
              class="filter-tab"
              [class.active]="filter() === 'all'"
              [attr.aria-selected]="filter() === 'all'"
              (click)="filter.set('all')"
            >
              Усі ({{ allRows().length }})
            </button>
            <button
              type="button"
              role="tab"
              class="filter-tab"
              [class.active]="filter() === 'sale'"
              [attr.aria-selected]="filter() === 'sale'"
              (click)="filter.set('sale')"
            >
              Продажі ({{ archivedSales().length }})
            </button>
            <button
              type="button"
              role="tab"
              class="filter-tab"
              [class.active]="filter() === 'service'"
              [attr.aria-selected]="filter() === 'service'"
              (click)="filter.set('service')"
            >
              Сервіс ({{ archivedServices().length }})
            </button>
          </div>

          <input
            type="search"
            class="form-control toolbar-search"
            placeholder="Пошук в архіві за №, клієнтом, телефоном або описом..."
            aria-label="Пошук в архіві"
            [value]="searchQuery()"
            (input)="onSearchInput($event)"
          >
        </div>

        @if (filteredRows().length === 0) {
          <div class="empty-state">
            Записів в архіві не знайдено.
          </div>
        } @else {
          <div class="table-wrap">
            <table class="crm-table">
              <thead>
                <tr>
                  <th>Тип</th>
                  <th>№ / Дата</th>
                  <th>Клієнт</th>
                  <th>Опис замовлення</th>
                  <th class="text-right">Сума</th>
                  <th class="text-right">Дії</th>
                </tr>
              </thead>
              <tbody>
                @for (row of filteredRows(); track row.kind + '-' + row.id) {
                  <tr>
                    <td>
                      <span
                        class="badge"
                        [class.badge-info]="row.kind === 'sale'"
                        [class.badge-warning]="row.kind === 'service'"
                      >
                        {{ row.kind === 'sale' ? 'Продаж' : 'Сервіс' }}
                      </span>
                    </td>
                    <td>
                      <div class="cell-primary">{{ row.number }}</div>
                      <div class="cell-muted">{{ row.createdAt | date: 'dd.MM.yyyy HH:mm' }}</div>
                    </td>
                    <td>
                      <div class="cell-primary">{{ row.customerName }}</div>
                      <div class="cell-muted">{{ row.customerPhone || '—' }}</div>
                    </td>
                    <td>{{ row.summary }}</td>
                    <td class="text-right cell-primary">
                      {{ row.amount | number: '1.0-0' }} грн
                    </td>
                    <td class="text-right">
                      <div class="btn-group">
                        <button
                          type="button"
                          class="btn btn-primary btn-sm"
                          (click)="openPrint(row)"
                        >
                          Друк A5
                        </button>
                        <button
                          type="button"
                          class="btn btn-secondary btn-sm"
                          (click)="restore(row)"
                        >
                          Відновити
                        </button>
                        <button
                          type="button"
                          class="btn btn-danger btn-sm"
                          (click)="remove(row)"
                        >
                          Видалити
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </section>

    @if (printingSale(); as sale) {
      <app-print-a5-modal [saleOrder]="sale" (closed)="printingSale.set(null)" />
    }

    @if (printingService(); as srv) {
      <app-print-a5-modal [serviceOrder]="srv" (closed)="printingService.set(null)" />
    }
  `,
})
export class ArchiveComponent {
  private readonly store = inject(CrmStoreService);

  protected readonly archivedSales = this.store.archivedSales;
  protected readonly archivedServices = this.store.archivedServices;

  protected readonly filter = signal<ArchiveFilter>('all');
  protected readonly searchQuery = signal('');
  protected readonly printingSale = signal<SaleOrder | null>(null);
  protected readonly printingService = signal<ServiceOrder | null>(null);

  protected readonly allRows = computed<ArchiveRow[]>(() => {
    const saleRows: ArchiveRow[] = this.archivedSales().map((sale) => ({
      id: sale.id,
      kind: 'sale',
      number: sale.number,
      createdAt: sale.createdAt,
      customerName: sale.customerName,
      customerPhone: sale.customerPhone,
      summary: sale.items.map((i) => `${i.productName} ×${i.qty}`).join(', '),
      amount: sale.total,
      sale,
    }));

    const serviceRows: ArchiveRow[] = this.archivedServices().map((srv) => ({
      id: srv.id,
      kind: 'service',
      number: srv.number,
      createdAt: srv.createdAt,
      customerName: srv.customerName,
      customerPhone: srv.customerPhone,
      summary: `${srv.deviceType} ${srv.deviceModel} — ${srv.issueDescription}`,
      amount: srv.estimatedCost,
      service: srv,
    }));

    return [...saleRows, ...serviceRows].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  });

  protected readonly filteredRows = computed(() => {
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

  protected onSearchInput(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
  }

  protected openPrint(row: ArchiveRow): void {
    if (row.kind === 'sale' && row.sale) {
      this.printingService.set(null);
      this.printingSale.set(row.sale);
    } else if (row.kind === 'service' && row.service) {
      this.printingSale.set(null);
      this.printingService.set(row.service);
    }
  }

  protected restore(row: ArchiveRow): void {
    if (row.kind === 'sale') {
      this.store.updateSaleStatus(row.id, 'Виконано');
    } else {
      this.store.updateServiceStatus(row.id, 'Видано');
    }
  }

  protected remove(row: ArchiveRow): void {
    if (row.kind === 'sale') {
      this.store.deleteSale(row.id);
    } else {
      this.store.deleteService(row.id);
    }
  }
}
