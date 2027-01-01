import type Highcharts from 'highcharts/esm/highcharts';
import { isRecord } from '../../core/error-utils';
import {
  PAYMENT_METHODS,
  PaymentMethod,
  Product,
  SaleOrder,
  ServiceOrder,
} from '../../core/models';

export type ReportPeriodMode = 'today' | 'week' | 'month' | 'year' | 'day' | 'range';
export type TimeBucketGranularity = 'hour' | 'day' | 'month';

export interface DateRangeBounds {
  readonly start: Date;
  readonly end: Date;
  readonly label: string;
  readonly granularity: TimeBucketGranularity;
  readonly previousStart: Date;
  readonly previousEnd: Date;
}

export interface PeriodResolveOptions {
  readonly now?: Date;
  readonly selectedDay?: Date | null;
  readonly rangeStart?: Date | null;
  readonly rangeEnd?: Date | null;
}

export interface DashboardKpis {
  readonly totalRevenue: number;
  readonly totalRevenueTrend: number | null;
  readonly salesRevenue: number;
  readonly salesRevenueTrend: number | null;
  readonly salesCount: number;
  readonly salesAvgCheck: number;
  readonly salesDiscountTotal: number;
  readonly serviceRevenue: number;
  readonly serviceRevenueTrend: number | null;
  readonly serviceCount: number;
  readonly serviceAvgCheck: number;
  readonly totalOrdersCount: number;
  readonly totalOrdersTrend: number | null;
  readonly estimatedSalesProfit: number | null;
  readonly hasUnmatchedCostItems: boolean;
}

export interface TimelineSeriesData {
  readonly categories: readonly string[];
  readonly salesRevenue: readonly number[];
  readonly serviceRevenue: readonly number[];
  readonly ordersCount: readonly number[];
  readonly granularity: TimeBucketGranularity;
}

export interface PaymentBreakdownItem {
  readonly method: PaymentMethod;
  readonly revenue: number;
  readonly count: number;
  readonly sharePercent: number;
}

export interface TopProductItem {
  readonly name: string;
  readonly revenue: number;
  readonly qty: number;
}

export interface DeviceTypeBreakdownItem {
  readonly deviceType: string;
  readonly count: number;
  readonly revenue: number;
}

export interface TechnicianBreakdownItem {
  readonly technician: string;
  readonly count: number;
  readonly revenue: number;
}

export interface DashboardReport {
  readonly kpis: DashboardKpis;
  readonly timeline: TimelineSeriesData;
  readonly paymentBreakdown: readonly PaymentBreakdownItem[];
  readonly topProducts: readonly TopProductItem[];
  readonly serviceByDeviceType: readonly DeviceTypeBreakdownItem[];
  readonly serviceByTechnician: readonly TechnicianBreakdownItem[];
  readonly filteredSales: readonly SaleOrder[];
  readonly filteredServices: readonly ServiceOrder[];
}

export interface BuildDashboardReportInput {
  readonly sales: readonly SaleOrder[];
  readonly services: readonly ServiceOrder[];
  readonly products: readonly Product[];
  readonly bounds: DateRangeBounds;
  readonly includeSales: boolean;
  readonly includeService: boolean;
  readonly includeCost: boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SHORT_WEEKDAYS_UK: readonly string[] = ['Нд', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
const SHORT_MONTHS_UK: readonly string[] = [
  'Січ',
  'Лют',
  'Бер',
  'Кві',
  'Тра',
  'Чер',
  'Лип',
  'Сер',
  'Вер',
  'Жов',
  'Лис',
  'Гру',
];
const FULL_MONTHS_UK: readonly string[] = [
  'Січень',
  'Лютий',
  'Березень',
  'Квітень',
  'Травень',
  'Червень',
  'Липень',
  'Серпень',
  'Вересень',
  'Жовтень',
  'Листопад',
  'Грудень',
];

const CHART_TEXT_PRIMARY = '#1e293b';
const CHART_TEXT_SECONDARY = '#334155';
const CHART_GRID_COLOR = '#e2e8f0';
const COLOR_SALES = '#1d4ed8';
const COLOR_SERVICE = '#0f766e';
const COLOR_ORDERS = '#b45309';
const PAYMENT_COLORS: Readonly<Record<PaymentMethod, string>> = {
  Готівка: '#0f766e',
  Картка: '#1d4ed8',
  Безготівковий: '#4338ca',
};

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

function isValidDate(value: Date | null | undefined): value is Date {
  return value instanceof Date && Number.isFinite(value.getTime());
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0);
}

function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

function dayDiffInclusive(start: Date, end: Date): number {
  const startUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endUtc = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.round((endUtc - startUtc) / MS_PER_DAY) + 1;
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

function readCustomNumber(custom: unknown, key: string): number {
  if (!isRecord(custom)) {
    return 0;
  }
  const value = custom[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : 0;
}

export function createEmptyDashboardReport(): DashboardReport {
  return {
    kpis: {
      totalRevenue: 0,
      totalRevenueTrend: null,
      salesRevenue: 0,
      salesRevenueTrend: null,
      salesCount: 0,
      salesAvgCheck: 0,
      salesDiscountTotal: 0,
      serviceRevenue: 0,
      serviceRevenueTrend: null,
      serviceCount: 0,
      serviceAvgCheck: 0,
      totalOrdersCount: 0,
      totalOrdersTrend: null,
      estimatedSalesProfit: null,
      hasUnmatchedCostItems: false,
    },
    timeline: {
      categories: [],
      salesRevenue: [],
      serviceRevenue: [],
      ordersCount: [],
      granularity: 'day',
    },
    paymentBreakdown: PAYMENT_METHODS.map((method) => ({
      method,
      revenue: 0,
      count: 0,
      sharePercent: 0,
    })),
    topProducts: [],
    serviceByDeviceType: [],
    serviceByTechnician: [],
    filteredSales: [],
    filteredServices: [],
  };
}

function formatMoneyUk(value: number): string {
  return `${Math.round(value).toLocaleString('uk-UA')} грн`;
}

export function formatDateUk(date: Date): string {
  return `${pad2(date.getDate())}.${pad2(date.getMonth() + 1)}.${date.getFullYear()}`;
}

export function getGranularityLabel(granularity: TimeBucketGranularity): string {
  switch (granularity) {
    case 'hour':
      return 'Погодинно';
    case 'day':
      return 'По днях';
    case 'month':
      return 'По місяцях';
  }
}

export function resolvePeriodBounds(
  mode: ReportPeriodMode,
  options: PeriodResolveOptions = {},
): DateRangeBounds | null {
  const now = isValidDate(options.now) ? options.now : new Date();

  switch (mode) {
    case 'today': {
      const start = startOfDay(now);
      const end = endOfDay(now);
      const prev = addDays(start, -1);
      return {
        start,
        end,
        label: `Сьогодні (${formatDateUk(start)})`,
        granularity: 'hour',
        previousStart: startOfDay(prev),
        previousEnd: endOfDay(prev),
      };
    }

    case 'week': {
      const offsetFromMonday = (now.getDay() + 6) % 7;
      const start = startOfDay(addDays(now, -offsetFromMonday));
      const end = endOfDay(addDays(start, 6));
      const prevStart = startOfDay(addDays(start, -7));
      const prevEnd = endOfDay(addDays(start, -1));
      return {
        start,
        end,
        label: `${formatDateUk(start)} — ${formatDateUk(end)}`,
        granularity: 'day',
        previousStart: prevStart,
        previousEnd: prevEnd,
      };
    }

    case 'month': {
      const year = now.getFullYear();
      const month = now.getMonth();
      const start = new Date(year, month, 1, 0, 0, 0, 0);
      const end = new Date(year, month + 1, 0, 23, 59, 59, 999);
      const prevStart = new Date(year, month - 1, 1, 0, 0, 0, 0);
      const prevEnd = new Date(year, month, 0, 23, 59, 59, 999);
      return {
        start,
        end,
        label: `${FULL_MONTHS_UK[month]} ${year}`,
        granularity: 'day',
        previousStart: prevStart,
        previousEnd: prevEnd,
      };
    }

    case 'year': {
      const year = now.getFullYear();
      const start = new Date(year, 0, 1, 0, 0, 0, 0);
      const end = new Date(year, 11, 31, 23, 59, 59, 999);
      const prevStart = new Date(year - 1, 0, 1, 0, 0, 0, 0);
      const prevEnd = new Date(year - 1, 11, 31, 23, 59, 59, 999);
      return {
        start,
        end,
        label: `${year} рік`,
        granularity: 'month',
        previousStart: prevStart,
        previousEnd: prevEnd,
      };
    }

    case 'day': {
      if (!isValidDate(options.selectedDay)) {
        return null;
      }
      const start = startOfDay(options.selectedDay);
      const end = endOfDay(options.selectedDay);
      const prev = addDays(start, -1);
      return {
        start,
        end,
        label: formatDateUk(start),
        granularity: 'hour',
        previousStart: startOfDay(prev),
        previousEnd: endOfDay(prev),
      };
    }

    case 'range': {
      if (!isValidDate(options.rangeStart) || !isValidDate(options.rangeEnd)) {
        return null;
      }
      const start = startOfDay(options.rangeStart);
      const end = endOfDay(options.rangeEnd);
      if (start.getTime() > end.getTime()) {
        return null;
      }
      const totalDays = dayDiffInclusive(start, end);
      const granularity: TimeBucketGranularity =
        totalDays === 1 ? 'hour' : totalDays <= 62 ? 'day' : 'month';
      const prevStart = startOfDay(addDays(start, -totalDays));
      const prevEnd = endOfDay(addDays(start, -1));
      const label =
        totalDays === 1 ? formatDateUk(start) : `${formatDateUk(start)} — ${formatDateUk(end)}`;
      return {
        start,
        end,
        label,
        granularity,
        previousStart: prevStart,
        previousEnd: prevEnd,
      };
    }
  }
}

export function filterOrdersByRange<T extends { readonly createdAt: string }>(
  items: readonly T[],
  start: Date,
  end: Date,
): readonly T[] {
  const startMs = start.getTime();
  const endMs = end.getTime();
  return items.filter((item) => {
    const timestamp = Date.parse(item.createdAt);
    if (!Number.isFinite(timestamp)) {
      return false;
    }
    return timestamp >= startMs && timestamp <= endMs;
  });
}

export function calculateTrendPercent(current: number, previous: number): number | null {
  if (previous === 0) {
    return null;
  }
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

function buildTimelineBuckets(
  bounds: DateRangeBounds,
  modeIsWeek: boolean,
): { readonly categories: string[]; readonly indexByKey: Map<string, number> } {
  const categories: string[] = [];
  const indexByKey = new Map<string, number>();

  if (bounds.granularity === 'hour') {
    for (let hour = 0; hour < 24; hour++) {
      const key = String(hour);
      indexByKey.set(key, categories.length);
      categories.push(`${pad2(hour)}:00`);
    }
    return { categories, indexByKey };
  }

  if (bounds.granularity === 'day') {
    let cursor = startOfDay(bounds.start);
    const last = startOfDay(bounds.end);
    while (cursor.getTime() <= last.getTime()) {
      const key = `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}-${pad2(cursor.getDate())}`;
      const dayLabel = `${pad2(cursor.getDate())}.${pad2(cursor.getMonth() + 1)}`;
      indexByKey.set(key, categories.length);
      categories.push(modeIsWeek ? `${SHORT_WEEKDAYS_UK[cursor.getDay()]} ${dayLabel}` : dayLabel);
      cursor = addDays(cursor, 1);
    }
    return { categories, indexByKey };
  }

  const multiYear = bounds.start.getFullYear() !== bounds.end.getFullYear();
  let year = bounds.start.getFullYear();
  let month = bounds.start.getMonth();
  const endYear = bounds.end.getFullYear();
  const endMonth = bounds.end.getMonth();

  while (year < endYear || (year === endYear && month <= endMonth)) {
    const key = `${year}-${pad2(month + 1)}`;
    indexByKey.set(key, categories.length);
    categories.push(multiYear ? `${SHORT_MONTHS_UK[month]} ${year}` : SHORT_MONTHS_UK[month]);
    month += 1;
    if (month > 11) {
      month = 0;
      year += 1;
    }
  }

  return { categories, indexByKey };
}

function getBucketKey(date: Date, granularity: TimeBucketGranularity): string {
  switch (granularity) {
    case 'hour':
      return String(date.getHours());
    case 'day':
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    case 'month':
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
  }
}

function computeEstimatedProfit(
  sales: readonly SaleOrder[],
  products: readonly Product[],
): { readonly profit: number | null; readonly hasUnmatchedCostItems: boolean } {
  if (sales.length === 0) {
    return { profit: 0, hasUnmatchedCostItems: false };
  }

  const costById = new Map<string, number>();
  const costBySku = new Map<string, number>();
  for (const product of products) {
    costById.set(product.id, product.costPrice);
    const normalizedSku = product.sku.trim().toLowerCase();
    if (normalizedSku) {
      costBySku.set(normalizedSku, product.costPrice);
    }
  }

  let totalRevenue = 0;
  let totalCost = 0;
  let totalItems = 0;
  let matchedItems = 0;

  for (const sale of sales) {
    totalRevenue += sale.total;
    for (const item of sale.items) {
      totalItems += 1;
      const byId = item.productId ? costById.get(item.productId) : undefined;
      const normalizedSku = item.sku.trim().toLowerCase();
      const bySku = normalizedSku ? costBySku.get(normalizedSku) : undefined;
      const unitCost = byId ?? bySku;
      if (unitCost !== undefined) {
        matchedItems += 1;
        totalCost += item.qty * unitCost;
      }
    }
  }

  if (totalItems > 0 && matchedItems === 0) {
    return { profit: null, hasUnmatchedCostItems: true };
  }

  return {
    profit: roundMoney(totalRevenue - totalCost),
    hasUnmatchedCostItems: matchedItems < totalItems,
  };
}

export function buildDashboardReport(input: BuildDashboardReportInput): DashboardReport {
  const { sales, services, products, bounds, includeSales, includeService, includeCost } = input;

  const filteredSales = includeSales ? filterOrdersByRange(sales, bounds.start, bounds.end) : [];
  const previousSales = includeSales
    ? filterOrdersByRange(sales, bounds.previousStart, bounds.previousEnd)
    : [];

  const filteredServices = includeService
    ? filterOrdersByRange(services, bounds.start, bounds.end)
    : [];
  const previousServices = includeService
    ? filterOrdersByRange(services, bounds.previousStart, bounds.previousEnd)
    : [];

  const salesRevenue = roundMoney(filteredSales.reduce((sum, s) => sum + s.total, 0));
  const previousSalesRevenue = roundMoney(previousSales.reduce((sum, s) => sum + s.total, 0));
  const salesCount = filteredSales.length;
  const salesAvgCheck = salesCount > 0 ? roundMoney(salesRevenue / salesCount) : 0;
  const salesDiscountTotal = roundMoney(filteredSales.reduce((sum, s) => sum + s.discount, 0));

  const serviceRevenue = roundMoney(
    filteredServices.reduce((sum, srv) => sum + srv.estimatedCost, 0),
  );
  const previousServiceRevenue = roundMoney(
    previousServices.reduce((sum, srv) => sum + srv.estimatedCost, 0),
  );
  const serviceCount = filteredServices.length;
  const serviceAvgCheck = serviceCount > 0 ? roundMoney(serviceRevenue / serviceCount) : 0;

  const totalRevenue = roundMoney(salesRevenue + serviceRevenue);
  const previousTotalRevenue = roundMoney(previousSalesRevenue + previousServiceRevenue);
  const totalOrdersCount = salesCount + serviceCount;
  const previousTotalOrdersCount = previousSales.length + previousServices.length;

  const profitResult =
    includeCost && includeSales
      ? computeEstimatedProfit(filteredSales, products)
      : { profit: null, hasUnmatchedCostItems: false };

  const isExactSevenDayWeek =
    bounds.granularity === 'day' &&
    dayDiffInclusive(bounds.start, bounds.end) === 7 &&
    bounds.start.getDay() === 1;

  const { categories, indexByKey } = buildTimelineBuckets(bounds, isExactSevenDayWeek);
  const timelineSales = new Array<number>(categories.length).fill(0);
  const timelineService = new Array<number>(categories.length).fill(0);
  const timelineOrders = new Array<number>(categories.length).fill(0);

  for (const sale of filteredSales) {
    const dt = new Date(sale.createdAt);
    const idx = indexByKey.get(getBucketKey(dt, bounds.granularity));
    if (idx !== undefined) {
      timelineSales[idx] = roundMoney(timelineSales[idx] + sale.total);
      timelineOrders[idx] += 1;
    }
  }

  for (const srv of filteredServices) {
    const dt = new Date(srv.createdAt);
    const idx = indexByKey.get(getBucketKey(dt, bounds.granularity));
    if (idx !== undefined) {
      timelineService[idx] = roundMoney(timelineService[idx] + srv.estimatedCost);
      timelineOrders[idx] += 1;
    }
  }

  const paymentMap = new Map<PaymentMethod, { revenue: number; count: number }>();
  for (const method of PAYMENT_METHODS) {
    paymentMap.set(method, { revenue: 0, count: 0 });
  }
  for (const sale of filteredSales) {
    const current = paymentMap.get(sale.paymentMethod) ?? { revenue: 0, count: 0 };
    paymentMap.set(sale.paymentMethod, {
      revenue: roundMoney(current.revenue + sale.total),
      count: current.count + 1,
    });
  }
  const paymentBreakdown: readonly PaymentBreakdownItem[] = PAYMENT_METHODS.map((method) => {
    const entry = paymentMap.get(method) ?? { revenue: 0, count: 0 };
    return {
      method,
      revenue: entry.revenue,
      count: entry.count,
      sharePercent: salesRevenue > 0 ? Math.round((entry.revenue / salesRevenue) * 1000) / 10 : 0,
    };
  });

  const productTotals = new Map<string, { name: string; revenue: number; qty: number }>();
  for (const sale of filteredSales) {
    for (const item of sale.items) {
      const label = item.productName.trim() || item.sku.trim() || 'Товар без назви';
      const key = label.toLowerCase();
      const entry = productTotals.get(key) ?? { name: label, revenue: 0, qty: 0 };
      productTotals.set(key, {
        name: entry.name,
        revenue: roundMoney(entry.revenue + item.qty * item.price),
        qty: entry.qty + item.qty,
      });
    }
  }
  const topProducts: readonly TopProductItem[] = [...productTotals.values()]
    .sort((a, b) => b.revenue - a.revenue || b.qty - a.qty || a.name.localeCompare(b.name, 'uk'))
    .slice(0, 7);

  const deviceMap = new Map<string, { count: number; revenue: number }>();
  for (const srv of filteredServices) {
    const entry = deviceMap.get(srv.deviceType) ?? { count: 0, revenue: 0 };
    deviceMap.set(srv.deviceType, {
      count: entry.count + 1,
      revenue: roundMoney(entry.revenue + srv.estimatedCost),
    });
  }
  const serviceByDeviceType: readonly DeviceTypeBreakdownItem[] = [...deviceMap.entries()]
    .map(([deviceType, stats]) => ({
      deviceType,
      count: stats.count,
      revenue: stats.revenue,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.revenue - a.revenue ||
        a.deviceType.localeCompare(b.deviceType, 'uk'),
    );

  const techMap = new Map<string, { count: number; revenue: number }>();
  for (const srv of filteredServices) {
    const technician = srv.technician.trim() || 'Не призначено';
    const entry = techMap.get(technician) ?? { count: 0, revenue: 0 };
    techMap.set(technician, {
      count: entry.count + 1,
      revenue: roundMoney(entry.revenue + srv.estimatedCost),
    });
  }
  const serviceByTechnician: readonly TechnicianBreakdownItem[] = [...techMap.entries()]
    .map(([technician, stats]) => ({
      technician,
      count: stats.count,
      revenue: stats.revenue,
    }))
    .sort(
      (a, b) =>
        b.count - a.count ||
        b.revenue - a.revenue ||
        a.technician.localeCompare(b.technician, 'uk'),
    );

  return {
    kpis: {
      totalRevenue,
      totalRevenueTrend: calculateTrendPercent(totalRevenue, previousTotalRevenue),
      salesRevenue,
      salesRevenueTrend: calculateTrendPercent(salesRevenue, previousSalesRevenue),
      salesCount,
      salesAvgCheck,
      salesDiscountTotal,
      serviceRevenue,
      serviceRevenueTrend: calculateTrendPercent(serviceRevenue, previousServiceRevenue),
      serviceCount,
      serviceAvgCheck,
      totalOrdersCount,
      totalOrdersTrend: calculateTrendPercent(totalOrdersCount, previousTotalOrdersCount),
      estimatedSalesProfit: profitResult.profit,
      hasUnmatchedCostItems: profitResult.hasUnmatchedCostItems,
    },
    timeline: {
      categories,
      salesRevenue: timelineSales,
      serviceRevenue: timelineService,
      ordersCount: timelineOrders,
      granularity: bounds.granularity,
    },
    paymentBreakdown,
    topProducts,
    serviceByDeviceType,
    serviceByTechnician,
    filteredSales,
    filteredServices,
  };
}

export function buildTimelineChartOptions(
  timeline: TimelineSeriesData,
  options: { readonly includeSales: boolean; readonly includeService: boolean },
): Highcharts.Options {
  const series: Highcharts.SeriesOptionsType[] = [];

  if (options.includeSales) {
    series.push({
      type: 'column',
      name: 'Продажі',
      data: [...timeline.salesRevenue],
      color: COLOR_SALES,
      yAxis: 0,
      tooltip: {
        valueSuffix: ' грн',
      },
    });
  }

  if (options.includeService) {
    series.push({
      type: 'column',
      name: 'Сервіс',
      data: [...timeline.serviceRevenue],
      color: COLOR_SERVICE,
      yAxis: 0,
      tooltip: {
        valueSuffix: ' грн',
      },
    });
  }

  series.push({
    type: 'spline',
    name: 'Кількість замовлень',
    data: [...timeline.ordersCount],
    color: COLOR_ORDERS,
    yAxis: 1,
    marker: {
      radius: 3.5,
      symbol: 'circle',
    },
  });

  return {
    chart: {
      backgroundColor: 'transparent',
      height: 330,
      style: {
        fontFamily: "'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif",
      },
    },
    title: { text: undefined },
    credits: { enabled: false },
    accessibility: {
      enabled: true,
      description:
        'Графік динаміки виручки продажів, сервісу та кількості замовлень за обраний період.',
    },
    xAxis: {
      categories: [...timeline.categories],
      crosshair: true,
      labels: {
        style: { color: CHART_TEXT_SECONDARY, fontSize: '12px' },
      },
      lineColor: '#cbd5e1',
    },
    yAxis: [
      {
        title: {
          text: 'Виручка, грн',
          style: { color: CHART_TEXT_PRIMARY, fontWeight: '600' },
        },
        labels: {
          style: { color: CHART_TEXT_SECONDARY, fontSize: '12px' },
          formatter: function () {
            const val = typeof this.value === 'number' ? this.value : 0;
            return val.toLocaleString('uk-UA');
          },
        },
        gridLineColor: CHART_GRID_COLOR,
        min: 0,
      },
      {
        title: {
          text: 'Замовлення, шт.',
          style: { color: COLOR_ORDERS, fontWeight: '600' },
        },
        labels: {
          style: { color: COLOR_ORDERS, fontSize: '12px' },
        },
        opposite: true,
        allowDecimals: false,
        gridLineWidth: 0,
        min: 0,
      },
    ],
    legend: {
      itemStyle: { color: CHART_TEXT_PRIMARY, fontWeight: '500' },
      itemHoverStyle: { color: '#0f172a' },
    },
    tooltip: {
      shared: true,
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      style: { color: CHART_TEXT_PRIMARY },
    },
    plotOptions: {
      column: {
        borderWidth: 0,
        borderRadius: 4,
        groupPadding: 0.14,
      },
    },
    series,
  };
}

export function buildPaymentChartOptions(
  items: readonly PaymentBreakdownItem[],
): Highcharts.Options {
  const nonZeroItems = items.filter((item) => item.revenue > 0 || item.count > 0);
  const totalCount = nonZeroItems.reduce((sum, i) => sum + i.count, 0);

  return {
    chart: {
      type: 'pie',
      backgroundColor: 'transparent',
      height: 300,
      style: {
        fontFamily: "'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif",
      },
    },
    title: { text: undefined },
    credits: { enabled: false },
    accessibility: {
      enabled: true,
      description: 'Розподіл продажів за способами оплати: готівка, картка, безготівковий.',
      point: {
        valueSuffix: ' грн',
      },
    },
    legend: {
      enabled: true,
      itemStyle: { color: CHART_TEXT_PRIMARY, fontWeight: '500' },
    },
    tooltip: {
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      style: { color: CHART_TEXT_PRIMARY },
      formatter: function () {
        const y = typeof this.y === 'number' ? this.y : 0;
        const pct = typeof this.percentage === 'number' ? this.percentage.toFixed(1) : '0.0';
        const count = readCustomNumber(this.options.custom, 'count');
        return `${this.name}: ${formatMoneyUk(y)} (${pct}%, замовлень: ${count})`;
      },
    },
    plotOptions: {
      pie: {
        innerSize: '58%',
        showInLegend: true,
        dataLabels: {
          enabled: true,
          distance: 14,
          style: {
            color: CHART_TEXT_PRIMARY,
            fontSize: '12px',
            fontWeight: '600',
            textOutline: 'none',
          },
          formatter: function () {
            const pct = typeof this.percentage === 'number' ? this.percentage : 0;
            return pct > 0 ? `${pct.toFixed(1)}%` : '';
          },
        },
      },
    },
    series: [
      {
        type: 'pie',
        name: 'Оплати',
        data: nonZeroItems.map((item) => ({
          name: item.method,
          y: item.revenue,
          color: PAYMENT_COLORS[item.method],
          custom: { count: item.count, totalCount },
        })),
      },
    ],
  };
}

export function buildTopProductsChartOptions(items: readonly TopProductItem[]): Highcharts.Options {
  return {
    chart: {
      type: 'bar',
      backgroundColor: 'transparent',
      height: 300,
      style: {
        fontFamily: "'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif",
      },
    },
    title: { text: undefined },
    credits: { enabled: false },
    accessibility: {
      enabled: true,
      description: 'Рейтинг найприбутковіших товарів за обраний період.',
    },
    legend: { enabled: false },
    xAxis: {
      categories: items.map((item) => item.name),
      labels: {
        style: { color: CHART_TEXT_PRIMARY, fontSize: '12px' },
      },
      lineColor: '#cbd5e1',
    },
    yAxis: {
      title: {
        text: 'Виручка, грн',
        style: { color: CHART_TEXT_SECONDARY, fontWeight: '600' },
      },
      labels: {
        style: { color: CHART_TEXT_SECONDARY, fontSize: '12px' },
        formatter: function () {
          const val = typeof this.value === 'number' ? this.value : 0;
          return val.toLocaleString('uk-UA');
        },
      },
      gridLineColor: CHART_GRID_COLOR,
      min: 0,
    },
    tooltip: {
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      style: { color: CHART_TEXT_PRIMARY },
      formatter: function () {
        const y = typeof this.y === 'number' ? this.y : 0;
        const qty = readCustomNumber(this.options.custom, 'qty');
        return `${String(this.category ?? '')}: ${formatMoneyUk(y)} (продано: ${qty} шт.)`;
      },
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        borderWidth: 0,
        dataLabels: {
          enabled: true,
          style: {
            color: CHART_TEXT_PRIMARY,
            fontSize: '11px',
            fontWeight: '600',
            textOutline: 'none',
          },
          formatter: function () {
            const y = typeof this.y === 'number' ? this.y : 0;
            return `${Math.round(y).toLocaleString('uk-UA')}`;
          },
        },
      },
    },
    series: [
      {
        type: 'bar',
        name: 'Виручка',
        color: COLOR_SALES,
        data: items.map((item) => ({
          y: item.revenue,
          custom: { qty: item.qty },
        })),
      },
    ],
  };
}

export function buildDeviceTypesChartOptions(
  items: readonly DeviceTypeBreakdownItem[],
): Highcharts.Options {
  return {
    chart: {
      type: 'bar',
      backgroundColor: 'transparent',
      height: 300,
      style: {
        fontFamily: "'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif",
      },
    },
    title: { text: undefined },
    credits: { enabled: false },
    accessibility: {
      enabled: true,
      description: 'Кількість сервісних заявок за типами пристроїв.',
    },
    legend: { enabled: false },
    xAxis: {
      categories: items.map((item) => item.deviceType),
      labels: {
        style: { color: CHART_TEXT_PRIMARY, fontSize: '12px' },
      },
      lineColor: '#cbd5e1',
    },
    yAxis: {
      title: {
        text: 'Заявки, шт.',
        style: { color: CHART_TEXT_SECONDARY, fontWeight: '600' },
      },
      labels: {
        style: { color: CHART_TEXT_SECONDARY, fontSize: '12px' },
      },
      allowDecimals: false,
      gridLineColor: CHART_GRID_COLOR,
      min: 0,
    },
    tooltip: {
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      style: { color: CHART_TEXT_PRIMARY },
      formatter: function () {
        const y = typeof this.y === 'number' ? this.y : 0;
        const revenue = readCustomNumber(this.options.custom, 'revenue');
        return `${String(this.category ?? '')}: ${y} заяв. (сума: ${formatMoneyUk(revenue)})`;
      },
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        borderWidth: 0,
        dataLabels: {
          enabled: true,
          style: {
            color: CHART_TEXT_PRIMARY,
            fontSize: '11px',
            fontWeight: '600',
            textOutline: 'none',
          },
        },
      },
    },
    series: [
      {
        type: 'bar',
        name: 'Заявки',
        color: COLOR_SERVICE,
        data: items.map((item) => ({
          y: item.count,
          custom: { revenue: item.revenue },
        })),
      },
    ],
  };
}

export function buildTechniciansChartOptions(
  items: readonly TechnicianBreakdownItem[],
): Highcharts.Options {
  return {
    chart: {
      type: 'bar',
      backgroundColor: 'transparent',
      height: 300,
      style: {
        fontFamily: "'Roboto', 'Segoe UI', Helvetica, Arial, sans-serif",
      },
    },
    title: { text: undefined },
    credits: { enabled: false },
    accessibility: {
      enabled: true,
      description: 'Розподіл сервісних заявок між майстрами.',
    },
    legend: { enabled: false },
    xAxis: {
      categories: items.map((item) => item.technician),
      labels: {
        style: { color: CHART_TEXT_PRIMARY, fontSize: '12px' },
      },
      lineColor: '#cbd5e1',
    },
    yAxis: {
      title: {
        text: 'Заявки, шт.',
        style: { color: CHART_TEXT_SECONDARY, fontWeight: '600' },
      },
      labels: {
        style: { color: CHART_TEXT_SECONDARY, fontSize: '12px' },
      },
      allowDecimals: false,
      gridLineColor: CHART_GRID_COLOR,
      min: 0,
    },
    tooltip: {
      backgroundColor: '#ffffff',
      borderColor: '#cbd5e1',
      style: { color: CHART_TEXT_PRIMARY },
      formatter: function () {
        const y = typeof this.y === 'number' ? this.y : 0;
        const revenue = readCustomNumber(this.options.custom, 'revenue');
        return `${String(this.category ?? '')}: ${y} заяв. (сума: ${formatMoneyUk(revenue)})`;
      },
    },
    plotOptions: {
      bar: {
        borderRadius: 4,
        borderWidth: 0,
        dataLabels: {
          enabled: true,
          style: {
            color: CHART_TEXT_PRIMARY,
            fontSize: '11px',
            fontWeight: '600',
            textOutline: 'none',
          },
        },
      },
    },
    series: [
      {
        type: 'bar',
        name: 'Заявки',
        color: '#0369a1',
        data: items.map((item) => ({
          y: item.count,
          custom: { revenue: item.revenue },
        })),
      },
    ],
  };
}
