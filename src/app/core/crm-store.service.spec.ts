import { TestBed } from '@angular/core/testing';
import { CrmStoreService, nextOrderNumber } from './crm-store.service';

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
      price: 750,
      stock: 3,
      warrantyMonths: 24,
      description: 'Оновлений опис',
    });

    const updated = store.products().find((p) => p.id === created.id);
    expect(updated?.name).toBe('Оновлений товар');
    expect(updated?.price).toBe(750);

    store.deleteProduct(created.id);
    expect(store.products().some((p) => p.id === created.id)).toBe(false);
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
});
