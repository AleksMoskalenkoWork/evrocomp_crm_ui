import { Product, SaleOrder, ServiceOrder } from '../../core/models';
import {
  buildDashboardReport,
  buildDeviceTypesChartOptions,
  buildPaymentChartOptions,
  buildTechniciansChartOptions,
  buildTimelineChartOptions,
  buildTopProductsChartOptions,
  calculateTrendPercent,
  filterOrdersByRange,
  resolvePeriodBounds,
} from './dashboard-analytics';

describe('dashboard-analytics', () => {
  const products: readonly Product[] = [
    {
      id: 'p-1',
      sku: 'SKU-1',
      name: 'Ноутбук A',
      category: 'Ноутбуки',
      costPrice: 10000,
      price: 12000,
      stock: 5,
      warrantyMonths: 12,
      description: '',
    },
    {
      id: 'p-2',
      sku: 'SKU-2',
      name: 'SSD 1TB',
      category: 'Комплектуючі',
      costPrice: 2000,
      price: 3000,
      stock: 10,
      warrantyMonths: 36,
      description: '',
    },
  ];

  const makeSale = (
    overrides: Partial<SaleOrder> & Pick<SaleOrder, 'id' | 'createdAt' | 'total'>,
  ): SaleOrder => ({
    number: `П-2026-${overrides.id}`,
    customerName: 'Клієнт',
    customerPhone: '+380 50 000 00 00',
    paymentMethod: 'Картка',
    status: 'Оплачено',
    items: [
      {
        productId: 'p-2',
        productName: 'SSD 1TB',
        sku: 'SKU-2',
        qty: 1,
        price: overrides.total,
        warrantyMonths: 36,
      },
    ],
    discount: 0,
    notes: '',
    ...overrides,
  });

  const makeService = (
    overrides: Partial<ServiceOrder> & Pick<ServiceOrder, 'id' | 'createdAt' | 'estimatedCost'>,
  ): ServiceOrder => ({
    number: `С-2026-${overrides.id}`,
    customerName: 'Клієнт',
    customerPhone: '+380 67 000 00 00',
    deviceType: 'Ноутбук',
    deviceModel: 'Model X',
    serialNumber: 'SN-1',
    issueDescription: 'Не працює',
    diagnostics: '',
    workDone: '',
    status: 'В роботі',
    technician: 'Бондар Сергій',
    ...overrides,
  });

  it('resolves today, week (Mon-Sun), month, and year boundaries in local time', () => {
    // Thursday 2026-12-31
    const now = new Date(2026, 11, 31, 14, 30, 0);

    const today = resolvePeriodBounds('today', { now });
    expect(today?.granularity).toBe('hour');
    expect(today?.start).toEqual(new Date(2026, 11, 31, 0, 0, 0, 0));
    expect(today?.end).toEqual(new Date(2026, 11, 31, 23, 59, 59, 999));
    expect(today?.previousStart).toEqual(new Date(2026, 11, 30, 0, 0, 0, 0));

    const week = resolvePeriodBounds('week', { now });
    expect(week?.granularity).toBe('day');
    expect(week?.start).toEqual(new Date(2026, 11, 28, 0, 0, 0, 0)); // Monday
    expect(week?.end).toEqual(new Date(2027, 0, 3, 23, 59, 59, 999)); // Sunday
    expect(week?.previousStart).toEqual(new Date(2026, 11, 21, 0, 0, 0, 0));
    expect(week?.previousEnd).toEqual(new Date(2026, 11, 27, 23, 59, 59, 999));

    const month = resolvePeriodBounds('month', { now });
    expect(month?.granularity).toBe('day');
    expect(month?.start).toEqual(new Date(2026, 11, 1, 0, 0, 0, 0));
    expect(month?.end).toEqual(new Date(2026, 11, 31, 23, 59, 59, 999));
    expect(month?.previousStart).toEqual(new Date(2026, 10, 1, 0, 0, 0, 0));
    expect(month?.previousEnd).toEqual(new Date(2026, 10, 30, 23, 59, 59, 999));

    const year = resolvePeriodBounds('year', { now });
    expect(year?.granularity).toBe('month');
    expect(year?.start).toEqual(new Date(2026, 0, 1, 0, 0, 0, 0));
    expect(year?.end).toEqual(new Date(2026, 11, 31, 23, 59, 59, 999));
    expect(year?.previousStart).toEqual(new Date(2025, 0, 1, 0, 0, 0, 0));
    expect(year?.previousEnd).toEqual(new Date(2025, 11, 31, 23, 59, 59, 999));
  });

  it('handles selected day and custom range boundaries and granularities', () => {
    expect(resolvePeriodBounds('day', { selectedDay: null })).toBeNull();
    expect(
      resolvePeriodBounds('range', {
        rangeStart: new Date(2026, 5, 10),
        rangeEnd: new Date(2026, 5, 5),
      }),
    ).toBeNull();
    expect(
      resolvePeriodBounds('range', { rangeStart: new Date(2026, 5, 10), rangeEnd: null }),
    ).toBeNull();

    const singleDayRange = resolvePeriodBounds('range', {
      rangeStart: new Date(2026, 5, 10),
      rangeEnd: new Date(2026, 5, 10),
    });
    expect(singleDayRange?.granularity).toBe('hour');

    const tenDayRange = resolvePeriodBounds('range', {
      rangeStart: new Date(2026, 5, 1),
      rangeEnd: new Date(2026, 5, 10),
    });
    expect(tenDayRange?.granularity).toBe('day');
    expect(tenDayRange?.previousStart).toEqual(new Date(2026, 4, 22, 0, 0, 0, 0));
    expect(tenDayRange?.previousEnd).toEqual(new Date(2026, 4, 31, 23, 59, 59, 999));

    const longRange = resolvePeriodBounds('range', {
      rangeStart: new Date(2026, 0, 1),
      rangeEnd: new Date(2026, 5, 30),
    });
    expect(longRange?.granularity).toBe('month');
  });

  it('skips invalid timestamps and returns null trend when previous is zero', () => {
    const start = new Date(2026, 11, 1, 0, 0, 0, 0);
    const end = new Date(2026, 11, 31, 23, 59, 59, 999);
    const filtered = filterOrdersByRange(
      [
        { id: '1', createdAt: 'not-a-date' },
        { id: '2', createdAt: new Date(2026, 11, 15, 12, 0, 0).toISOString() },
      ],
      start,
      end,
    );
    expect(filtered.map((x) => x.id)).toEqual(['2']);
    expect(calculateTrendPercent(100, 0)).toBeNull();
    expect(calculateTrendPercent(150, 100)).toBe(50);
    expect(calculateTrendPercent(50, 100)).toBe(-50);
  });

  it('includes archived orders, calculates profit with RBAC flags, and caps top products at 7', () => {
    const bounds = resolvePeriodBounds('month', { now: new Date(2026, 11, 20, 12, 0, 0) })!;
    const sales: SaleOrder[] = [
      makeSale({
        id: '1',
        createdAt: new Date(2026, 11, 10, 10, 0, 0).toISOString(),
        status: 'Архів',
        paymentMethod: 'Готівка',
        discount: 200,
        total: 2800,
        items: [
          {
            productId: 'p-2',
            productName: 'SSD 1TB',
            sku: 'SKU-2',
            qty: 1,
            price: 3000,
            warrantyMonths: 36,
          },
        ],
      }),
      makeSale({
        id: '2',
        createdAt: new Date(2026, 11, 12, 11, 0, 0).toISOString(),
        paymentMethod: 'Картка',
        total: 12000,
        items: Array.from({ length: 8 }, (_, idx) => ({
          productId: '',
          productName: `Товар ${idx + 1}`,
          sku: idx === 0 ? 'SKU-1' : `UNKNOWN-${idx}`,
          qty: 1,
          price: (idx + 1) * 100,
          warrantyMonths: 12,
        })),
      }),
      // Previous month sale for trend comparison
      makeSale({
        id: 'prev',
        createdAt: new Date(2026, 10, 15, 11, 0, 0).toISOString(),
        total: 7400,
      }),
    ];

    const services: ServiceOrder[] = [
      makeService({
        id: 's1',
        createdAt: new Date(2026, 11, 10, 15, 0, 0).toISOString(),
        status: 'Архів',
        deviceType: 'Ноутбук',
        technician: '',
        estimatedCost: 1200,
      }),
      makeService({
        id: 's2',
        createdAt: new Date(2026, 11, 12, 16, 0, 0).toISOString(),
        deviceType: 'Монітор',
        technician: 'Бондар Сергій',
        estimatedCost: 800,
      }),
    ];

    const adminReport = buildDashboardReport({
      sales,
      services,
      products,
      bounds,
      includeSales: true,
      includeService: true,
      includeCost: true,
    });

    expect(adminReport.kpis.salesCount).toBe(2);
    expect(adminReport.kpis.salesRevenue).toBe(14800);
    expect(adminReport.kpis.salesDiscountTotal).toBe(200);
    expect(adminReport.kpis.salesRevenueTrend).toBe(100);
    expect(adminReport.kpis.serviceCount).toBe(2);
    expect(adminReport.kpis.serviceRevenue).toBe(2000);
    expect(adminReport.kpis.totalRevenue).toBe(16800);
    expect(adminReport.kpis.estimatedSalesProfit).toBe(2800); // 14800 - (2000 + 10000)
    expect(adminReport.kpis.hasUnmatchedCostItems).toBe(true);
    expect(adminReport.topProducts.length).toBe(7);
    expect(adminReport.serviceByTechnician.some((t) => t.technician === 'Не призначено')).toBe(
      true,
    );
    expect(adminReport.timeline.categories.length).toBe(31);

    const techReport = buildDashboardReport({
      sales,
      services,
      products,
      bounds,
      includeSales: false,
      includeService: true,
      includeCost: false,
    });

    expect(techReport.kpis.salesCount).toBe(0);
    expect(techReport.kpis.salesRevenue).toBe(0);
    expect(techReport.kpis.salesAvgCheck).toBe(0);
    expect(techReport.kpis.estimatedSalesProfit).toBeNull();
    expect(techReport.kpis.serviceCount).toBe(2);
    expect(techReport.filteredSales.length).toBe(0);

    // Chart option builders produce valid Highcharts config without credits
    expect(
      buildTimelineChartOptions(adminReport.timeline, {
        includeSales: true,
        includeService: true,
      }).credits?.enabled,
    ).toBe(false);
    expect(buildPaymentChartOptions(adminReport.paymentBreakdown).series?.length).toBe(1);
    expect(buildTopProductsChartOptions(adminReport.topProducts).series?.length).toBe(1);
    expect(buildDeviceTypesChartOptions(adminReport.serviceByDeviceType).series?.length).toBe(1);
    expect(buildTechniciansChartOptions(adminReport.serviceByTechnician).series?.length).toBe(1);
  });

  it('returns zero avg checks and null profit for unmatched items only', () => {
    const bounds = resolvePeriodBounds('today', { now: new Date(2026, 11, 20, 12, 0, 0) })!;
    const emptyReport = buildDashboardReport({
      sales: [],
      services: [],
      products,
      bounds,
      includeSales: true,
      includeService: true,
      includeCost: true,
    });
    expect(emptyReport.kpis.salesAvgCheck).toBe(0);
    expect(emptyReport.kpis.serviceAvgCheck).toBe(0);
    expect(emptyReport.kpis.estimatedSalesProfit).toBe(0);
    expect(emptyReport.timeline.categories.length).toBe(24);
  });
});
