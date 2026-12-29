import { TestBed } from '@angular/core/testing';
import { CrmStoreService, nextOrderNumber } from './crm-store.service';
import { calculateProductMarkup } from './models';

const STORAGE_KEY = 'evrocomp_crm_data_v1';

describe('CrmStoreService', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('loads seed data when storage is empty', () => {
    const store = TestBed.inject(CrmStoreService);
    expect(store.products().length).toBeGreaterThan(0);
    expect(store.activeSales().length).toBeGreaterThan(0);
    expect(store.activeServices().length).toBeGreaterThan(0);
  });

  it('falls back to seed data when storage JSON is corrupted', () => {
    localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const store = TestBed.inject(CrmStoreService);
    expect(store.products().length).toBe(6);
  });

  it('rejects invalid-shape persisted state via runtime type guards', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        products: [{ id: 'x', sku: 'BAD', category: 'Неіснуюча категорія' }],
        sales: [],
        services: [],
      }),
    );
    const store = TestBed.inject(CrmStoreService);
    expect(store.products().length).toBe(6);
  });

  it('supports adding, updating, and deleting products', () => {
    const store = TestBed.inject(CrmStoreService);
    const created = store.addProduct({
      sku: 'TEST-1',
      name: 'Тестовий товар',
      category: 'Інше',
      costPrice: 350,
      price: 500,
      stock: 5,
      warrantyMonths: 12,
      description: 'Опис',
    });

    expect(store.products().some((p) => p.id === created.id)).toBe(true);

    store.updateProduct(created.id, {
      sku: 'TEST-1',
      name: 'Оновлений товар',
      category: 'Периферія',
      costPrice: 500,
      price: 750,
      stock: 3,
      warrantyMonths: 24,
      description: 'Оновлений опис',
    });

    const updated = store.products().find((p) => p.id === created.id);
    expect(updated?.name).toBe('Оновлений товар');
    expect(updated?.costPrice).toBe(500);
    expect(updated?.price).toBe(750);

    store.deleteProduct(created.id);
    expect(store.products().some((p) => p.id === created.id)).toBe(false);
  });

  it('generates unique 6-digit numeric SKUs', () => {
    const store = TestBed.inject(CrmStoreService);
    const generated = new Set<string>();
    for (let i = 0; i < 20; i++) {
      const sku = store.generateUniqueSku();
      expect(sku).toMatch(/^\d{6}$/);
      expect(store.isSkuDuplicate(sku)).toBe(false);
      generated.add(sku);
    }
    expect(generated.size).toBeGreaterThan(15);
  });

  it('calculates product markup amount and percentage accurately', () => {
    expect(calculateProductMarkup(1000, 1250)).toEqual({ amount: 250, percent: 25 });
    expect(calculateProductMarkup(1000, 1000)).toEqual({ amount: 0, percent: 0 });
    expect(calculateProductMarkup(1000, 800)).toEqual({ amount: -200, percent: -20 });
    expect(calculateProductMarkup(0, 500)).toEqual({ amount: 500, percent: null });
    expect(calculateProductMarkup(0, 0)).toEqual({ amount: 0, percent: null });
  });

  it('loads legacy persisted products without costPrice and allows empty category', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        products: [
          {
            id: 'legacy-1',
            sku: '',
            name: 'Старий товар',
            category: '',
            price: 1200,
            stock: 2,
            warrantyMonths: 6,
            description: '',
          },
        ],
        sales: [],
        services: [],
      }),
    );
    const store = TestBed.inject(CrmStoreService);
    expect(store.products().length).toBe(1);
    expect(store.products()[0].costPrice).toBe(0);
    expect(store.products()[0].category).toBe('');
  });

  it('deducts product stock when creating a sale and archives orders by status', () => {
    const store = TestBed.inject(CrmStoreService);
    const targetProduct = store.products()[0];
    const initialStock = targetProduct.stock;

    const sale = store.addSale({
      customerName: 'Тест Клієнт',
      customerPhone: '+380 50 000 00 00',
      paymentMethod: 'Готівка',
      status: 'Нове',
      items: [
        {
          productId: targetProduct.id,
          productName: targetProduct.name,
          sku: targetProduct.sku,
          qty: 2,
          price: targetProduct.price,
          warrantyMonths: targetProduct.warrantyMonths,
        },
      ],
      discount: 0,
      total: targetProduct.price * 2,
      notes: '',
    });

    const afterProduct = store.products().find((p) => p.id === targetProduct.id);
    expect(afterProduct?.stock).toBe(Math.max(0, initialStock - 2));
    expect(store.activeSales().some((s) => s.id === sale.id)).toBe(true);

    store.updateSaleStatus(sale.id, 'Архів');
    expect(store.archivedSales().some((s) => s.id === sale.id)).toBe(true);
  });

  it('supports adding, updating, archiving, and deleting service orders', () => {
    const store = TestBed.inject(CrmStoreService);
    const created = store.addService({
      customerName: 'Клієнт Сервісу',
      customerPhone: '+380 63 111 22 33',
      deviceType: 'Ноутбук',
      deviceModel: 'ThinkPad T14',
      serialNumber: 'SN-999',
      issueDescription: 'Не заряджається',
      diagnostics: '',
      workDone: '',
      estimatedCost: 1200,
      status: 'Прийнято',
      technician: 'Майстер 1',
    });

    store.updateService(created.id, {
      customerName: created.customerName,
      customerPhone: created.customerPhone,
      deviceType: created.deviceType,
      deviceModel: created.deviceModel,
      serialNumber: created.serialNumber,
      issueDescription: created.issueDescription,
      diagnostics: 'Несправний контролер живлення',
      workDone: 'Заміна контролера',
      estimatedCost: 1800,
      status: 'Готово',
      technician: created.technician,
    });

    const updated = store.services().find((s) => s.id === created.id);
    expect(updated?.status).toBe('Готово');
    expect(updated?.estimatedCost).toBe(1800);

    store.updateServiceStatus(created.id, 'Архів');
    expect(store.archivedServices().some((s) => s.id === created.id)).toBe(true);

    store.deleteService(created.id);
    expect(store.services().some((s) => s.id === created.id)).toBe(false);
  });

  it('generates monotonic collision-free order numbers after deletions', () => {
    expect(nextOrderNumber('П', [], 2026)).toBe('П-2026-001');
    expect(nextOrderNumber('П', ['П-2026-001', 'П-2026-005', 'П-2025-099'], 2026)).toBe(
      'П-2026-006',
    );
    expect(nextOrderNumber('С', ['С-2026-002', 'INVALID'], 2026)).toBe('С-2026-003');

    const store = TestBed.inject(CrmStoreService);
    const firstSale = store.addSale({
      customerName: 'Перший',
      customerPhone: '',
      paymentMethod: 'Готівка',
      status: 'Нове',
      items: [],
      discount: 0,
      total: 0,
      notes: '',
    });
    store.deleteSale(store.sales()[1].id);
    const secondSale = store.addSale({
      customerName: 'Другий',
      customerPhone: '',
      paymentMethod: 'Картка',
      status: 'Нове',
      items: [],
      discount: 0,
      total: 0,
      notes: '',
    });

    expect(secondSale.number).not.toBe(firstSale.number);
    const firstSeq = Number.parseInt(firstSale.number.split('-')[2], 10);
    const secondSeq = Number.parseInt(secondSale.number.split('-')[2], 10);
    expect(secondSeq).toBe(firstSeq + 1);
  });

  it('detects duplicate SKU case-insensitively and ignores the excluded product id', () => {
    const store = TestBed.inject(CrmStoreService);
    const existing = store.products()[0];

    expect(store.isSkuDuplicate(existing.sku)).toBe(true);
    expect(store.isSkuDuplicate(`  ${existing.sku.toLowerCase()}  `)).toBe(true);
    expect(store.isSkuDuplicate(existing.sku, existing.id)).toBe(false);
    expect(store.isSkuDuplicate('UNIQUE-SKU-999')).toBe(false);
    expect(store.isSkuDuplicate('   ')).toBe(false);
  });

  it('clamps sale discount to subtotal and computes total from items', () => {
    const store = TestBed.inject(CrmStoreService);
    const product = store.products()[1];
    const sale = store.addSale({
      customerName: 'Тест Знижка',
      customerPhone: '',
      paymentMethod: 'Картка',
      status: 'Нове',
      items: [
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          qty: 2,
          price: 1000,
          warrantyMonths: 12,
        },
      ],
      discount: 9999,
      total: 0,
      notes: '',
    });

    expect(sale.discount).toBe(2000);
    expect(sale.total).toBe(0);

    const normalSale = store.addSale({
      customerName: 'Тест Норм',
      customerPhone: '',
      paymentMethod: 'Готівка',
      status: 'Нове',
      items: [
        {
          productId: product.id,
          productName: product.name,
          sku: product.sku,
          qty: 2,
          price: 1000,
          warrantyMonths: 12,
        },
      ],
      discount: 250,
      total: 1,
      notes: '',
    });

    expect(normalSale.discount).toBe(250);
    expect(normalSale.total).toBe(1750);
  });

  it('preserves previousStatus across archive and restore for sales and falls back to Виконано', () => {
    const store = TestBed.inject(CrmStoreService);
    const activeSale = store.activeSales()[0];
    expect(activeSale.status).toBe('Оплачено');

    const archived = store.archiveSale(activeSale.id);
    expect(archived?.status).toBe('Архів');
    expect(archived?.previousStatus).toBe('Оплачено');

    const restored = store.restoreSale(activeSale.id);
    expect(restored?.status).toBe('Оплачено');
    expect(restored?.previousStatus).toBeUndefined();

    // Legacy seed archived order has no previousStatus -> falls back to 'Виконано'.
    const legacyArchived = store.archivedSales().find((s) => s.id === 's-2');
    expect(legacyArchived).toBeDefined();
    expect(legacyArchived?.previousStatus).toBeUndefined();

    const restoredLegacy = store.restoreSale('s-2');
    expect(restoredLegacy?.status).toBe('Виконано');
  });

  it('preserves previousStatus across archive and restore for services and falls back to Видано', () => {
    const store = TestBed.inject(CrmStoreService);
    const activeService = store.activeServices()[0];
    expect(activeService.status).toBe('В роботі');

    const archived = store.archiveService(activeService.id);
    expect(archived?.status).toBe('Архів');
    expect(archived?.previousStatus).toBe('В роботі');

    const restored = store.restoreService(activeService.id);
    expect(restored?.status).toBe('В роботі');
    expect(restored?.previousStatus).toBeUndefined();

    // Legacy seed archived service has no previousStatus -> falls back to 'Видано'.
    const legacyArchived = store.archivedServices().find((s) => s.id === 'r-2');
    expect(legacyArchived).toBeDefined();
    expect(legacyArchived?.previousStatus).toBeUndefined();

    const restoredLegacy = store.restoreService('r-2');
    expect(restoredLegacy?.status).toBe('Видано');
  });
});
