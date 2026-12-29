import { Injectable, computed, signal } from '@angular/core';
import {
  Product,
  SaleItem,
  SaleOrder,
  SaleStatus,
  ServiceOrder,
  ServiceStatus,
  isActiveSaleStatus,
  isActiveServiceStatus,
  isDeviceType,
  isPaymentMethod,
  isProductCategory,
  isSaleStatus,
  isServiceStatus,
} from './models';

const STORAGE_KEY = 'evrocomp_crm_data_v1';

interface PersistedState {
  readonly products: readonly Product[];
  readonly sales: readonly SaleOrder[];
  readonly services: readonly ServiceOrder[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isProduct(value: unknown): value is Product {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isString(value['id']) &&
    isString(value['sku']) &&
    isString(value['name']) &&
    (value['category'] === '' || isProductCategory(value['category'])) &&
    (value['costPrice'] === undefined || isNonNegativeNumber(value['costPrice'])) &&
    isNonNegativeNumber(value['price']) &&
    isNonNegativeNumber(value['stock']) &&
    isNonNegativeNumber(value['warrantyMonths']) &&
    isString(value['description'])
  );
}

function isSaleItem(value: unknown): value is SaleItem {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isString(value['productId']) &&
    isString(value['productName']) &&
    isString(value['sku']) &&
    isNonNegativeNumber(value['qty']) &&
    isNonNegativeNumber(value['price']) &&
    isNonNegativeNumber(value['warrantyMonths'])
  );
}

function isSaleOrder(value: unknown): value is SaleOrder {
  if (!isRecord(value)) {
    return false;
  }
  const items = value['items'];
  return (
    isString(value['id']) &&
    isString(value['number']) &&
    isString(value['createdAt']) &&
    isString(value['customerName']) &&
    isString(value['customerPhone']) &&
    isPaymentMethod(value['paymentMethod']) &&
    isSaleStatus(value['status']) &&
    (value['previousStatus'] === undefined || isActiveSaleStatus(value['previousStatus'])) &&
    Array.isArray(items) &&
    items.every(isSaleItem) &&
    isNonNegativeNumber(value['discount']) &&
    isNonNegativeNumber(value['total']) &&
    isString(value['notes'])
  );
}

function isServiceOrder(value: unknown): value is ServiceOrder {
  if (!isRecord(value)) {
    return false;
  }
  return (
    isString(value['id']) &&
    isString(value['number']) &&
    isString(value['createdAt']) &&
    isString(value['customerName']) &&
    isString(value['customerPhone']) &&
    isDeviceType(value['deviceType']) &&
    isString(value['deviceModel']) &&
    isString(value['serialNumber']) &&
    isString(value['issueDescription']) &&
    isString(value['diagnostics']) &&
    isString(value['workDone']) &&
    isNonNegativeNumber(value['estimatedCost']) &&
    isServiceStatus(value['status']) &&
    (value['previousStatus'] === undefined || isActiveServiceStatus(value['previousStatus'])) &&
    isString(value['technician'])
  );
}

function isPersistedState(value: unknown): value is PersistedState {
  if (!isRecord(value)) {
    return false;
  }
  const products = value['products'];
  const sales = value['sales'];
  const services = value['services'];
  return (
    Array.isArray(products) &&
    products.every(isProduct) &&
    Array.isArray(sales) &&
    sales.every(isSaleOrder) &&
    Array.isArray(services) &&
    services.every(isServiceOrder)
  );
}

const INITIAL_PRODUCTS: readonly Product[] = [
  {
    id: 'p-1',
    sku: 'NB-LEN-15',
    name: 'Ноутбук Lenovo IdeaPad Slim 3 15.6"',
    category: 'Ноутбуки',
    costPrice: 17900,
    price: 21490,
    stock: 4,
    warrantyMonths: 12,
    description: 'Ryzen 5 7520U, 16 ГБ RAM, SSD 512 ГБ, FHD IPS',
  },
  {
    id: 'p-2',
    sku: 'SSD-SAM-1TB',
    name: 'SSD Samsung 980 NVMe 1TB',
    category: 'Комплектуючі',
    costPrice: 3100,
    price: 3890,
    stock: 11,
    warrantyMonths: 36,
    description: 'M.2 PCIe 3.0 x4, читання до 3500 МБ/с',
  },
  {
    id: 'p-3',
    sku: 'MON-DEL-24',
    name: 'Монітор Dell S2421HN 23.8" IPS',
    category: 'Монітори',
    costPrice: 5100,
    price: 6250,
    stock: 3,
    warrantyMonths: 24,
    description: 'Full HD, 75 Гц, 2x HDMI, AMD FreeSync',
  },
  {
    id: 'p-4',
    sku: 'RAM-KIN-16',
    name: 'Оперативна памʼять Kingston Fury DDR4 16GB',
    category: 'Комплектуючі',
    costPrice: 1350,
    price: 1790,
    stock: 14,
    warrantyMonths: 60,
    description: '3200 МГц, CL16, радіатор охолодження',
  },
  {
    id: 'p-5',
    sku: 'MOU-LOG-M185',
    name: 'Миша Logitech M185 Wireless',
    category: 'Периферія',
    costPrice: 410,
    price: 599,
    stock: 18,
    warrantyMonths: 12,
    description: 'Бездротова 2.4 ГГц, USB-приймач, сіра',
  },
  {
    id: 'p-6',
    sku: 'ROU-TPL-AX23',
    name: 'Роутер TP-Link Archer AX23 Wi-Fi 6',
    category: 'Мережеве обладнання',
    costPrice: 1820,
    price: 2299,
    stock: 2,
    warrantyMonths: 24,
    description: 'AX1800, гігабітні порти, 4 антени',
  },
];

const INITIAL_SALES: readonly SaleOrder[] = [
  {
    id: 's-1',
    number: 'П-2026-001',
    createdAt: '2026-12-20T11:30:00.000Z',
    customerName: 'Коваленко Олександр',
    customerPhone: '+380 67 451 22 10',
    paymentMethod: 'Картка',
    status: 'Оплачено',
    items: [
      {
        productId: 'p-2',
        productName: 'SSD Samsung 980 NVMe 1TB',
        sku: 'SSD-SAM-1TB',
        qty: 1,
        price: 3890,
        warrantyMonths: 36,
      },
      {
        productId: 'p-5',
        productName: 'Миша Logitech M185 Wireless',
        sku: 'MOU-LOG-M185',
        qty: 1,
        price: 599,
        warrantyMonths: 12,
      },
    ],
    discount: 0,
    total: 4489,
    notes: 'Потрібна копія товарного чеку.',
  },
  {
    id: 's-2',
    number: 'П-2026-002',
    createdAt: '2026-12-12T15:10:00.000Z',
    customerName: 'ТОВ "Смарт Офіс"',
    customerPhone: '+380 50 901 33 44',
    paymentMethod: 'Безготівковий',
    status: 'Архів',
    items: [
      {
        productId: 'p-3',
        productName: 'Монітор Dell S2421HN 23.8" IPS',
        sku: 'MON-DEL-24',
        qty: 2,
        price: 6250,
        warrantyMonths: 24,
      },
    ],
    discount: 500,
    total: 12000,
    notes: 'Видаткова накладна підписана.',
  },
];

const INITIAL_SERVICES: readonly ServiceOrder[] = [
  {
    id: 'r-1',
    number: 'С-2026-001',
    createdAt: '2026-12-22T09:45:00.000Z',
    customerName: 'Мельник Ірина',
    customerPhone: '+380 93 214 88 05',
    deviceType: 'Ноутбук',
    deviceModel: 'ASUS VivoBook 15 X515',
    serialNumber: 'M8N0CV123456',
    issueDescription: 'Сильно гріється та шумить вентилятор під час роботи.',
    diagnostics: 'Висохла термопаста, забруднена система охолодження.',
    workDone: 'Чистка СО, заміна термопасти Arctic MX-4, стрес-тест.',
    estimatedCost: 950,
    status: 'В роботі',
    technician: 'Бондар Сергій',
  },
  {
    id: 'r-2',
    number: 'С-2026-002',
    createdAt: '2026-12-10T14:20:00.000Z',
    customerName: 'Ткаченко Дмитро',
    customerPhone: '+380 63 778 19 02',
    deviceType: 'Стаціонарний ПК',
    deviceModel: 'Custom PC (i5-12400F / RTX 3060)',
    serialNumber: 'PC-2024-882',
    issueDescription: 'Не вмикається після стрибка напруги.',
    diagnostics: 'Несправний блок живлення 650W.',
    workDone: 'Заміна БЖ, перевірка материнської плати та накопичувачів.',
    estimatedCost: 2650,
    status: 'Архів',
    technician: 'Бондар Сергій',
  },
];

export function nextOrderNumber(
  prefix: 'П' | 'С',
  existingNumbers: readonly string[],
  year: number,
): string {
  const pattern = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let maxSeq = 0;

  for (const num of existingNumbers) {
    const match = pattern.exec(num);
    if (!match) {
      continue;
    }
    const parsed = Number.parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > maxSeq) {
      maxSeq = parsed;
    }
  }

  return `${prefix}-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class CrmStoreService {
  private readonly initialState = this.loadState();

  private readonly _products = signal<readonly Product[]>(this.initialState.products);
  private readonly _sales = signal<readonly SaleOrder[]>(this.initialState.sales);
  private readonly _services = signal<readonly ServiceOrder[]>(this.initialState.services);

  readonly products = this._products.asReadonly();
  readonly sales = this._sales.asReadonly();
  readonly services = this._services.asReadonly();

  readonly activeSales = computed<readonly SaleOrder[]>(() =>
    this._sales().filter((order) => order.status !== 'Архів'),
  );
  readonly archivedSales = computed<readonly SaleOrder[]>(() =>
    this._sales().filter((order) => order.status === 'Архів'),
  );
  readonly activeServices = computed<readonly ServiceOrder[]>(() =>
    this._services().filter((order) => order.status !== 'Архів'),
  );
  readonly archivedServices = computed<readonly ServiceOrder[]>(() =>
    this._services().filter((order) => order.status === 'Архів'),
  );

  isSkuDuplicate(sku: string, excludeProductId?: string): boolean {
    const normalized = sku.trim().toLowerCase();
    if (!normalized) {
      return false;
    }
    return this._products().some(
      (product) =>
        product.id !== excludeProductId && product.sku.trim().toLowerCase() === normalized,
    );
  }

  generateUniqueSku(): string {
    const existing = new Set(this._products().map((p) => p.sku.trim().toLowerCase()));
    for (let attempt = 0; attempt < 100; attempt++) {
      const candidate = String(Math.floor(100000 + Math.random() * 900000));
      if (!existing.has(candidate)) {
        return candidate;
      }
    }
    for (let code = 100000; code <= 999999; code++) {
      const candidate = String(code);
      if (!existing.has(candidate)) {
        return candidate;
      }
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  addProduct(data: Omit<Product, 'id'>): Product {
    const product: Product = { ...data, id: this.createId('p') };
    this._products.update((items) => [product, ...items]);
    this.saveState();
    return product;
  }

  updateProduct(id: string, patch: Omit<Product, 'id'>): void {
    this._products.update((items) =>
      items.map((item) => (item.id === id ? { ...patch, id } : item)),
    );
    this.saveState();
  }

  deleteProduct(id: string): void {
    this._products.update((items) => items.filter((item) => item.id !== id));
    this.saveState();
  }

  addSale(data: Omit<SaleOrder, 'id' | 'number' | 'createdAt'>): SaleOrder {
    const year = new Date().getFullYear();
    const subtotal = data.items.reduce((sum, item) => sum + item.qty * item.price, 0);
    const normalizedDiscount =
      data.items.length > 0
        ? Math.min(subtotal, Math.max(0, data.discount))
        : Math.max(0, data.discount);
    const total = Math.max(0, subtotal - normalizedDiscount);
    const order: SaleOrder = {
      ...data,
      discount: normalizedDiscount,
      total,
      id: this.createId('s'),
      number: nextOrderNumber(
        'П',
        this._sales().map((item) => item.number),
        year,
      ),
      createdAt: new Date().toISOString(),
    };

    this._sales.update((items) => [order, ...items]);

    // Deduct sold quantities from catalog stock.
    this._products.update((items) =>
      items.map((product) => {
        const soldQty = order.items
          .filter((i) => i.productId === product.id)
          .reduce((sum, i) => sum + i.qty, 0);
        if (soldQty === 0) return product;
        return { ...product, stock: Math.max(0, product.stock - soldQty) };
      }),
    );

    this.saveState();
    return order;
  }

  updateSaleStatus(id: string, status: SaleStatus): void {
    this._sales.update((items) =>
      items.map((item) => {
        if (item.id !== id) {
          return item;
        }
        if (status === 'Архів') {
          return item.status === 'Архів'
            ? item
            : { ...item, status, previousStatus: item.status };
        }
        const { previousStatus: _ignored, ...rest } = item;
        return { ...rest, status };
      }),
    );
    this.saveState();
  }

  archiveSale(id: string): SaleOrder | null {
    const target = this._sales().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    this.updateSaleStatus(id, 'Архів');
    return this._sales().find((item) => item.id === id) ?? null;
  }

  restoreSale(id: string): SaleOrder | null {
    const target = this._sales().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    const restoredStatus = target.previousStatus ?? 'Виконано';
    this.updateSaleStatus(id, restoredStatus);
    return this._sales().find((item) => item.id === id) ?? null;
  }

  deleteSale(id: string): void {
    this._sales.update((items) => items.filter((item) => item.id !== id));
    this.saveState();
  }

  addService(
    data: Omit<ServiceOrder, 'id' | 'number' | 'createdAt'>,
  ): ServiceOrder {
    const year = new Date().getFullYear();
    const order: ServiceOrder = {
      ...data,
      id: this.createId('r'),
      number: nextOrderNumber(
        'С',
        this._services().map((item) => item.number),
        year,
      ),
      createdAt: new Date().toISOString(),
    };
    this._services.update((items) => [order, ...items]);
    this.saveState();
    return order;
  }

  updateService(
    id: string,
    patch: Omit<ServiceOrder, 'id' | 'number' | 'createdAt'>,
  ): void {
    this._services.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    this.saveState();
  }

  updateServiceStatus(id: string, status: ServiceStatus): void {
    this._services.update((items) =>
      items.map((item) => {
        if (item.id !== id) {
          return item;
        }
        if (status === 'Архів') {
          return item.status === 'Архів'
            ? item
            : { ...item, status, previousStatus: item.status };
        }
        const { previousStatus: _ignored, ...rest } = item;
        return { ...rest, status };
      }),
    );
    this.saveState();
  }

  archiveService(id: string): ServiceOrder | null {
    const target = this._services().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    this.updateServiceStatus(id, 'Архів');
    return this._services().find((item) => item.id === id) ?? null;
  }

  restoreService(id: string): ServiceOrder | null {
    const target = this._services().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    const restoredStatus = target.previousStatus ?? 'Видано';
    this.updateServiceStatus(id, restoredStatus);
    return this._services().find((item) => item.id === id) ?? null;
  }

  deleteService(id: string): void {
    this._services.update((items) => items.filter((item) => item.id !== id));
    this.saveState();
  }

  private createId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  private loadState(): PersistedState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isPersistedState(parsed)) {
          return {
            ...parsed,
            products: parsed.products.map((p) => ({ ...p, costPrice: p.costPrice ?? 0 })),
          };
        }
      }
    } catch {
      // Fallback to seed data if storage is unavailable or corrupted.
    }
    return {
      products: INITIAL_PRODUCTS,
      sales: INITIAL_SALES,
      services: INITIAL_SERVICES,
    };
  }

  private saveState(): void {
    try {
      const payload: PersistedState = {
        products: this._products(),
        sales: this._sales(),
        services: this._services(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy errors.
    }
  }
}
