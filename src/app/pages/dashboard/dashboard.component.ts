import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { HighchartsChartComponent } from 'highcharts-angular';
import { AuthService } from '../../core/auth.service';
import { CrmStoreService } from '../../core/crm-store.service';
import {
  ReportPeriodMode,
  buildDashboardReport,
  buildDeviceTypesChartOptions,
  buildPaymentChartOptions,
  buildTechniciansChartOptions,
  buildTimelineChartOptions,
  buildTopProductsChartOptions,
  getGranularityLabel,
  resolvePeriodBounds,
} from './dashboard-analytics';
import { provideUkDateAdapter } from './uk-date-adapter';

interface PeriodOption {
  readonly value: ReportPeriodMode;
  readonly label: string;
}

const PERIOD_OPTIONS: readonly PeriodOption[] = [
  { value: 'today', label: 'Сьогодні' },
  { value: 'week', label: 'Тиждень' },
  { value: 'month', label: 'Місяць' },
  { value: 'year', label: 'Рік' },
  { value: 'day', label: 'Обраний день' },
  { value: 'range', label: 'Обраний період' },
];

@Component({
  selector: 'app-dashboard',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCardModule,
    MatChipsModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressBarModule,
    MatTableModule,
    MatTabsModule,
    HighchartsChartComponent,
  ],
  providers: [...provideUkDateAdapter()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="dashboard-section">
      <div class="page-header">
        <div>
          <h1 class="page-title">Дашборд</h1>
          <p class="page-subtitle">Аналітика та звіти продажів і сервісу за обраний період</p>
        </div>
        <button mat-stroked-button type="button" [disabled]="loading()" (click)="refreshData()">
          <mat-icon aria-hidden="true">refresh</mat-icon>
          Оновити
        </button>
      </div>

      <mat-card appearance="outlined">
        <mat-card-content class="controls-card">
          <div class="controls-row">
            <mat-button-toggle-group
              class="period-toggle-group"
              aria-label="Період звіту"
              [hideSingleSelectionIndicator]="true"
              [value]="periodMode()"
              (valueChange)="onPeriodModeChange($event)"
            >
              @for (opt of periodOptions; track opt.value) {
                <mat-button-toggle [value]="opt.value">{{ opt.label }}</mat-button-toggle>
              }
            </mat-button-toggle-group>

            @if (activeBounds(); as bounds) {
              <div class="period-summary">
                <span>
                  Період: <span class="period-summary-label">{{ bounds.label }}</span>
                </span>
                <mat-chip-set aria-label="Деталізація графіка">
                  <mat-chip highlighted class="chip-info">{{ granularityLabel() }}</mat-chip>
                </mat-chip-set>
              </div>
            }
          </div>

          @if (periodMode() === 'day') {
            <div class="picker-row">
              <mat-form-field class="date-picker-field" subscriptSizing="dynamic">
                <mat-label>Оберіть день</mat-label>
                <input
                  matInput
                  [matDatepicker]="dayPicker"
                  [formControl]="selectedDayControl"
                  placeholder="дд.мм.рррр"
                >
                <mat-datepicker-toggle matIconSuffix [for]="dayPicker" />
                <mat-datepicker #dayPicker />
              </mat-form-field>
            </div>
          }

          @if (periodMode() === 'range') {
            <div class="picker-row">
              <mat-form-field class="date-picker-field" subscriptSizing="dynamic">
                <mat-label>Оберіть період</mat-label>
                <mat-date-range-input [formGroup]="rangeForm" [rangePicker]="rangePicker">
                  <input matStartDate formControlName="start" placeholder="Початок">
                  <input matEndDate formControlName="end" placeholder="Кінець">
                </mat-date-range-input>
                <mat-datepicker-toggle matIconSuffix [for]="rangePicker" />
                <mat-date-range-picker #rangePicker />
              </mat-form-field>

              @if (rangeErrorMessage(); as rangeErr) {
                <span class="inline-alert" role="alert">{{ rangeErr }}</span>
              }
            </div>
          }
        </mat-card-content>
      </mat-card>

      @if (loading()) {
        <mat-progress-bar mode="indeterminate" aria-label="Завантаження даних дашборду" />
      }

      @if (error(); as err) {
        <div class="dashboard-alert" role="alert">
          <span>{{ err }}</span>
          <button mat-stroked-button type="button" (click)="refreshData()">Спробувати ще раз</button>
        </div>
      }

      @if (activeBounds(); as bounds) {
        <div class="stats-grid">
          @if (canViewSales() && canViewService()) {
            <mat-card appearance="outlined">
              <mat-card-content class="kpi-card-content">
                <div class="stat-label">Загальна виручка</div>
                <div class="stat-value primary">
                  {{ report().kpis.totalRevenue | number: '1.0-0' }} грн
                </div>
                <div class="kpi-meta">Продажі + сервіс (включно з архівом)</div>
                <div class="trend-row">
                  <span
                    class="trend-badge"
                    [class.trend-positive]="(report().kpis.totalRevenueTrend ?? 0) > 0 && report().kpis.totalRevenueTrend !== null"
                    [class.trend-negative]="(report().kpis.totalRevenueTrend ?? 0) < 0"
                    [class.trend-neutral]="report().kpis.totalRevenueTrend === null || report().kpis.totalRevenueTrend === 0"
                  >
                    @if (report().kpis.totalRevenueTrend !== null) {
                      <mat-icon class="trend-icon" aria-hidden="true">{{
                        report().kpis.totalRevenueTrend! > 0
                          ? 'trending_up'
                          : report().kpis.totalRevenueTrend! < 0
                            ? 'trending_down'
                            : 'trending_flat'
                      }}</mat-icon>
                      {{ formatTrend(report().kpis.totalRevenueTrend!) }}
                    } @else {
                      Немає даних для порівняння
                    }
                  </span>
                </div>
              </mat-card-content>
            </mat-card>
          }

          @if (canViewSales()) {
            <mat-card appearance="outlined">
              <mat-card-content class="kpi-card-content">
                <div class="stat-label">Продажі</div>
                <div class="stat-value primary">
                  {{ report().kpis.salesRevenue | number: '1.0-0' }} грн
                </div>
                <div class="kpi-meta">
                  {{ report().kpis.salesCount }} зам. &middot; сер. чек
                  {{ report().kpis.salesAvgCheck | number: '1.0-0' }} грн
                </div>
                @if (report().kpis.salesDiscountTotal > 0) {
                  <div class="kpi-meta">
                    Знижки: -{{ report().kpis.salesDiscountTotal | number: '1.0-0' }} грн
                  </div>
                }
                <div class="trend-row">
                  <span
                    class="trend-badge"
                    [class.trend-positive]="(report().kpis.salesRevenueTrend ?? 0) > 0 && report().kpis.salesRevenueTrend !== null"
                    [class.trend-negative]="(report().kpis.salesRevenueTrend ?? 0) < 0"
                    [class.trend-neutral]="report().kpis.salesRevenueTrend === null || report().kpis.salesRevenueTrend === 0"
                  >
                    @if (report().kpis.salesRevenueTrend !== null) {
                      <mat-icon class="trend-icon" aria-hidden="true">{{
                        report().kpis.salesRevenueTrend! > 0
                          ? 'trending_up'
                          : report().kpis.salesRevenueTrend! < 0
                            ? 'trending_down'
                            : 'trending_flat'
                      }}</mat-icon>
                      {{ formatTrend(report().kpis.salesRevenueTrend!) }}
                    } @else {
                      Немає даних для порівняння
                    }
                  </span>
                </div>
              </mat-card-content>
            </mat-card>
          }

          @if (canViewService()) {
            <mat-card appearance="outlined">
              <mat-card-content class="kpi-card-content">
                <div class="stat-label">Сервіс</div>
                <div class="stat-value success">
                  {{ report().kpis.serviceRevenue | number: '1.0-0' }} грн
                </div>
                <div class="kpi-meta">
                  {{ report().kpis.serviceCount }} заяв. &middot; сер. чек
                  {{ report().kpis.serviceAvgCheck | number: '1.0-0' }} грн
                </div>
                <div class="trend-row">
                  <span
                    class="trend-badge"
                    [class.trend-positive]="(report().kpis.serviceRevenueTrend ?? 0) > 0 && report().kpis.serviceRevenueTrend !== null"
                    [class.trend-negative]="(report().kpis.serviceRevenueTrend ?? 0) < 0"
                    [class.trend-neutral]="report().kpis.serviceRevenueTrend === null || report().kpis.serviceRevenueTrend === 0"
                  >
                    @if (report().kpis.serviceRevenueTrend !== null) {
                      <mat-icon class="trend-icon" aria-hidden="true">{{
                        report().kpis.serviceRevenueTrend! > 0
                          ? 'trending_up'
                          : report().kpis.serviceRevenueTrend! < 0
                            ? 'trending_down'
                            : 'trending_flat'
                      }}</mat-icon>
                      {{ formatTrend(report().kpis.serviceRevenueTrend!) }}
                    } @else {
                      Немає даних для порівняння
                    }
                  </span>
                </div>
              </mat-card-content>
            </mat-card>
          }

          <mat-card appearance="outlined">
            <mat-card-content class="kpi-card-content">
              <div class="stat-label">Усього операцій</div>
              <div class="stat-value">{{ report().kpis.totalOrdersCount }}</div>
              <div class="kpi-meta">{{ ordersBreakdownText() }}</div>
              <div class="trend-row">
                <span
                  class="trend-badge"
                  [class.trend-positive]="(report().kpis.totalOrdersTrend ?? 0) > 0 && report().kpis.totalOrdersTrend !== null"
                  [class.trend-negative]="(report().kpis.totalOrdersTrend ?? 0) < 0"
                  [class.trend-neutral]="report().kpis.totalOrdersTrend === null || report().kpis.totalOrdersTrend === 0"
                >
                  @if (report().kpis.totalOrdersTrend !== null) {
                    <mat-icon class="trend-icon" aria-hidden="true">{{
                      report().kpis.totalOrdersTrend! > 0
                        ? 'trending_up'
                        : report().kpis.totalOrdersTrend! < 0
                          ? 'trending_down'
                          : 'trending_flat'
                    }}</mat-icon>
                    {{ formatTrend(report().kpis.totalOrdersTrend!) }}
                  } @else {
                    Немає даних для порівняння
                  }
                </span>
              </div>
            </mat-card-content>
          </mat-card>

          @if (canViewCost() && canViewSales()) {
            <mat-card appearance="outlined">
              <mat-card-content class="kpi-card-content">
                <div class="stat-label">Орієнтовний прибуток (продажі)</div>
                @if (report().kpis.estimatedSalesProfit !== null) {
                  <div
                    class="stat-value"
                    [class.success]="report().kpis.estimatedSalesProfit! >= 0"
                    [class.warning]="report().kpis.estimatedSalesProfit! < 0"
                  >
                    {{ report().kpis.estimatedSalesProfit | number: '1.0-0' }} грн
                  </div>
                  <div class="kpi-meta">
                    @if (report().kpis.hasUnmatchedCostItems) {
                      * Частина позицій не знайдена в каталозі
                    } @else {
                      За поточною собівартістю товарів
                    }
                  </div>
                } @else {
                  <div class="stat-value">—</div>
                  <div class="kpi-meta">Недостатньо даних про собівартість</div>
                }
              </mat-card-content>
            </mat-card>
          }
        </div>

        <mat-card appearance="outlined" class="chart-card">
          <mat-card-content>
            <h2 class="chart-card-title">Динаміка виручки та замовлень</h2>
            <p class="chart-card-subtitle">
              {{ bounds.label }} &middot; деталізація: {{ granularityLabel() }}
            </p>
            @if (report().kpis.totalOrdersCount > 0) {
              <highcharts-chart
                [options]="timelineChartOptions()"
                class="chart-canvas chart-canvas-tall"
              />
            } @else {
              <div class="chart-empty">
                <mat-icon class="empty-state-icon" aria-hidden="true">bar_chart</mat-icon>
                <span>За обраний період немає даних для побудови графіка.</span>
              </div>
            }
          </mat-card-content>
        </mat-card>

        <div class="charts-grid">
          @if (canViewSales()) {
            <mat-card appearance="outlined" class="chart-card">
              <mat-card-content>
                <h2 class="chart-card-title">Структура оплат (продажі)</h2>
                <p class="chart-card-subtitle">Розподіл виручки за способом оплати</p>
                @if (hasPaymentData()) {
                  <highcharts-chart [options]="paymentChartOptions()" class="chart-canvas" />
                } @else {
                  <div class="chart-empty">
                    <mat-icon class="empty-state-icon" aria-hidden="true">pie_chart</mat-icon>
                    <span>Немає продажів за обраний період.</span>
                  </div>
                }
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="chart-card">
              <mat-card-content>
                <h2 class="chart-card-title">Топ товарів за виручкою</h2>
                <p class="chart-card-subtitle">До 7 найпопулярніших позицій за сумою продажів</p>
                @if (report().topProducts.length > 0) {
                  <highcharts-chart [options]="topProductsChartOptions()" class="chart-canvas" />
                } @else {
                  <div class="chart-empty">
                    <mat-icon class="empty-state-icon" aria-hidden="true">leaderboard</mat-icon>
                    <span>Немає проданих товарів за обраний період.</span>
                  </div>
                }
              </mat-card-content>
            </mat-card>
          }

          @if (canViewService()) {
            <mat-card appearance="outlined" class="chart-card">
              <mat-card-content>
                <h2 class="chart-card-title">Сервіс за типами пристроїв</h2>
                <p class="chart-card-subtitle">Кількість заявок і сума робіт за категоріями</p>
                @if (report().serviceByDeviceType.length > 0) {
                  <highcharts-chart [options]="deviceTypesChartOptions()" class="chart-canvas" />
                } @else {
                  <div class="chart-empty">
                    <mat-icon class="empty-state-icon" aria-hidden="true">devices</mat-icon>
                    <span>Немає сервісних заявок за обраний період.</span>
                  </div>
                }
              </mat-card-content>
            </mat-card>

            <mat-card appearance="outlined" class="chart-card">
              <mat-card-content>
                <h2 class="chart-card-title">Навантаження майстрів</h2>
                <p class="chart-card-subtitle">Розподіл сервісних заявок між виконавцями</p>
                @if (report().serviceByTechnician.length > 0) {
                  <highcharts-chart [options]="techniciansChartOptions()" class="chart-canvas" />
                } @else {
                  <div class="chart-empty">
                    <mat-icon class="empty-state-icon" aria-hidden="true">engineering</mat-icon>
                    <span>Немає сервісних заявок за обраний період.</span>
                  </div>
                }
              </mat-card-content>
            </mat-card>
          }
        </div>

        <mat-card appearance="outlined">
          <div class="operations-card-header">
            <h2 class="chart-card-title">Операції за період</h2>
            <p class="chart-card-subtitle">
              Усі активні та архівні записи, що потрапляють у вибраний проміжок часу
            </p>
          </div>

          <mat-tab-group animationDuration="0ms">
            @if (canViewSales()) {
              <mat-tab [label]="'Продажі (' + report().filteredSales.length + ')'">
                <div
                  class="tab-panel table-wrap"
                  tabindex="0"
                  role="region"
                  aria-label="Таблиця продажів за період"
                >
                  <table mat-table [dataSource]="report().filteredSales" class="full-width-table">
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

                    <ng-container matColumnDef="payment">
                      <th mat-header-cell *matHeaderCellDef>Оплата</th>
                      <td mat-cell *matCellDef="let order">{{ order.paymentMethod }}</td>
                    </ng-container>

                    <ng-container matColumnDef="status">
                      <th mat-header-cell *matHeaderCellDef>Статус</th>
                      <td mat-cell *matCellDef="let order">
                        <mat-chip-set aria-label="Статус продажу">
                          <mat-chip highlighted [class]="saleStatusChipClass(order.status)">
                            {{ order.status }}
                          </mat-chip>
                        </mat-chip-set>
                      </td>
                    </ng-container>

                    <ng-container matColumnDef="total">
                      <th mat-header-cell *matHeaderCellDef class="text-right">Сума</th>
                      <td mat-cell *matCellDef="let order" class="text-right cell-primary">
                        {{ order.total | number: '1.0-0' }} грн
                      </td>
                    </ng-container>

                    <tr mat-header-row *matHeaderRowDef="salesColumns"></tr>
                    <tr mat-row *matRowDef="let row; columns: salesColumns"></tr>

                    <tr *matNoDataRow>
                      <td class="empty-state" [attr.colspan]="salesColumns.length">
                        <span>Продажів за обраний період не знайдено.</span>
                      </td>
                    </tr>
                  </table>
                </div>
              </mat-tab>
            }

            @if (canViewService()) {
              <mat-tab [label]="'Сервіс (' + report().filteredServices.length + ')'">
                <div
                  class="tab-panel table-wrap"
                  tabindex="0"
                  role="region"
                  aria-label="Таблиця сервісних заявок за період"
                >
                  <table mat-table [dataSource]="report().filteredServices" class="full-width-table">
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
                        @if (srv.technician) {
                          <div class="cell-muted">Майстер: {{ srv.technician }}</div>
                        }
                      </td>
                    </ng-container>

                    <ng-container matColumnDef="status">
                      <th mat-header-cell *matHeaderCellDef>Статус</th>
                      <td mat-cell *matCellDef="let srv">
                        <mat-chip-set aria-label="Статус сервісної заявки">
                          <mat-chip highlighted [class]="serviceStatusChipClass(srv.status)">
                            {{ srv.status }}
                          </mat-chip>
                        </mat-chip-set>
                      </td>
                    </ng-container>

                    <ng-container matColumnDef="cost">
                      <th mat-header-cell *matHeaderCellDef class="text-right">Вартість</th>
                      <td mat-cell *matCellDef="let srv" class="text-right cell-primary">
                        {{ srv.estimatedCost | number: '1.0-0' }} грн
                      </td>
                    </ng-container>

                    <tr mat-header-row *matHeaderRowDef="serviceColumns"></tr>
                    <tr mat-row *matRowDef="let row; columns: serviceColumns"></tr>

                    <tr *matNoDataRow>
                      <td class="empty-state" [attr.colspan]="serviceColumns.length">
                        <span>Сервісних заявок за обраний період не знайдено.</span>
                      </td>
                    </tr>
                  </table>
                </div>
              </mat-tab>
            }
          </mat-tab-group>
        </mat-card>
      }
    </section>
  `,
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  private readonly auth = inject(AuthService);
  private readonly store = inject(CrmStoreService);

  protected readonly periodOptions = PERIOD_OPTIONS;
  protected readonly salesColumns: readonly string[] = [
    'number',
    'customer',
    'payment',
    'status',
    'total',
  ];
  protected readonly serviceColumns: readonly string[] = [
    'number',
    'customer',
    'device',
    'status',
    'cost',
  ];

  protected readonly loading = this.store.loading;
  protected readonly error = this.store.error;

  protected readonly canViewSales = computed(() => this.auth.hasPermission('sales.view'));
  protected readonly canViewService = computed(() => this.auth.hasPermission('service.view'));
  protected readonly canViewCost = computed(() => this.auth.hasPermission('catalog.view_cost'));

  private readonly now = new Date();
  private readonly defaultRangeStart = new Date(this.now.getFullYear(), this.now.getMonth(), 1);
  private readonly defaultRangeEnd = new Date(
    this.now.getFullYear(),
    this.now.getMonth(),
    this.now.getDate(),
  );

  protected readonly periodMode = signal<ReportPeriodMode>('month');

  protected readonly selectedDayControl = new FormControl<Date | null>(
    new Date(this.now.getFullYear(), this.now.getMonth(), this.now.getDate()),
  );

  protected readonly rangeForm = new FormGroup({
    start: new FormControl<Date | null>(this.defaultRangeStart),
    end: new FormControl<Date | null>(this.defaultRangeEnd),
  });

  private readonly selectedDayValue = toSignal(this.selectedDayControl.valueChanges, {
    initialValue: this.selectedDayControl.value,
  });

  private readonly rangeValue = toSignal(this.rangeForm.valueChanges, {
    initialValue: this.rangeForm.value,
  });

  protected readonly activeBounds = computed(() =>
    resolvePeriodBounds(this.periodMode(), {
      now: new Date(),
      selectedDay: this.selectedDayValue(),
      rangeStart: this.rangeValue().start ?? null,
      rangeEnd: this.rangeValue().end ?? null,
    }),
  );

  protected readonly rangeErrorMessage = computed<string | null>(() => {
    if (this.periodMode() !== 'range') {
      return null;
    }
    const start = this.rangeValue().start;
    const end = this.rangeValue().end;
    if (!start || !end) {
      return 'Оберіть дату початку та дату завершення періоду.';
    }
    const startTime = new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime();
    const endTime = new Date(end.getFullYear(), end.getMonth(), end.getDate()).getTime();
    if (startTime > endTime) {
      return 'Дата початку не може бути пізнішою за дату завершення.';
    }
    return null;
  });

  protected readonly granularityLabel = computed(() => {
    const bounds = this.activeBounds();
    return bounds ? getGranularityLabel(bounds.granularity) : '';
  });

  protected readonly report = computed(() => {
    const bounds = this.activeBounds();
    if (!bounds) {
      return buildDashboardReport({
        sales: [],
        services: [],
        products: [],
        bounds: resolvePeriodBounds('month')!,
        includeSales: false,
        includeService: false,
        includeCost: false,
      });
    }
    return buildDashboardReport({
      sales: this.store.sales(),
      services: this.store.services(),
      products: this.store.products(),
      bounds,
      includeSales: this.canViewSales(),
      includeService: this.canViewService(),
      includeCost: this.canViewCost(),
    });
  });

  protected readonly ordersBreakdownText = computed(() => {
    const kpis = this.report().kpis;
    if (this.canViewSales() && this.canViewService()) {
      return `${kpis.salesCount} продажів · ${kpis.serviceCount} сервісних заявок`;
    }
    if (this.canViewSales()) {
      return `${kpis.salesCount} продажів`;
    }
    return `${kpis.serviceCount} сервісних заявок`;
  });

  protected readonly hasPaymentData = computed(() =>
    this.report().paymentBreakdown.some((item) => item.revenue > 0 || item.count > 0),
  );

  protected readonly timelineChartOptions = computed(() =>
    buildTimelineChartOptions(this.report().timeline, {
      includeSales: this.canViewSales(),
      includeService: this.canViewService(),
    }),
  );

  protected readonly paymentChartOptions = computed(() =>
    buildPaymentChartOptions(this.report().paymentBreakdown),
  );

  protected readonly topProductsChartOptions = computed(() =>
    buildTopProductsChartOptions(this.report().topProducts),
  );

  protected readonly deviceTypesChartOptions = computed(() =>
    buildDeviceTypesChartOptions(this.report().serviceByDeviceType),
  );

  protected readonly techniciansChartOptions = computed(() =>
    buildTechniciansChartOptions(this.report().serviceByTechnician),
  );

  protected onPeriodModeChange(value: ReportPeriodMode): void {
    this.periodMode.set(value);
  }

  protected refreshData(): void {
    void this.store.loadAll();
  }

  protected formatTrend(trend: number): string {
    const prefix = trend > 0 ? '+' : '';
    return `${prefix}${trend.toFixed(1)}% до попереднього періоду`;
  }

  protected saleStatusChipClass(status: string): string {
    switch (status) {
      case 'Оплачено':
      case 'Виконано':
        return 'chip-success';
      case 'Нове':
        return 'chip-warning';
      case 'Архів':
        return 'chip-neutral';
      default:
        return 'chip-info';
    }
  }

  protected serviceStatusChipClass(status: string): string {
    switch (status) {
      case 'Готово':
      case 'Видано':
        return 'chip-success';
      case 'В роботі':
      case 'Діагностика':
        return 'chip-warning';
      case 'Архів':
        return 'chip-neutral';
      default:
        return 'chip-info';
    }
  }
}
