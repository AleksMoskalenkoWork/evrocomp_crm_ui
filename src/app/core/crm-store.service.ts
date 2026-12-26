import { Injectable, computed, signal } from '@angular/core';
import {
  Product,
  SaleOrder,
  SaleStatus,
  ServiceOrder,
  ServiceStatus,
} from './models';

const STORAGE_KEY = 'evrocomp_crm_data_v1';

interface PersistedState {
  products: Product[];
  sales: SaleOrder[];
  services: ServiceOrder[];
}

const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'p-1',
    sku: 'NB-LEN-15',
    name: 'Ноутбук Lenovo IdeaPad Slim 3 15.6"',
    category: 'Ноутбуки',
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
    price: 2299,
    stock: 2,
    warrantyMonths: 24,
    description: 'AX1800, гігабітні порти, 4 антени',
  },
];

const INITIAL_SALES: SaleOrder[] = [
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

const INITIAL_SERVICES: ServiceOrder[] = [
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

@Injectable({ providedIn: 'root' })
export class CrmStoreService {
  private readonly initialState = this.loadState();

  readonly products = signal<Product[]>(this.initialState.products);
  readonly sales = signal<SaleOrder[]>(this.initialState.sales);
  readonly services = signal<ServiceOrder[]>(this.initialState.services);

  readonly activeSales = computed(() =>
    this.sales().filter((order) => order.status !== 'Архів'),
  );
  readonly archivedSales = computed(() =>
    this.sales().filter((order) => order.status === 'Архів'),
  );
  readonly activeServices = computed(() =>
    this.services().filter((order) => order.status !== 'Архів'),
  );
  readonly archivedServices = computed(() =>
    this.services().filter((order) => order.status === 'Архів'),
  );

  addProduct(data: Omit<Product, 'id'>): Product {
    const product: Product = { ...data, id: this.createId('p') };
    this.products.update((items) => [product, ...items]);
    this.saveState();
    return product;
  }

  updateProduct(id: string, patch: Omit<Product, 'id'>): void {
    this.products.update((items) =>
      items.map((item) => (item.id === id ? { ...patch, id } : item)),
    );
    this.saveState();
  }

  deleteProduct(id: string): void {
    this.products.update((items) => items.filter((item) => item.id !== id));
    this.saveState();
  }

  addSale(data: Omit<SaleOrder, 'id' | 'number' | 'createdAt'>): SaleOrder {
    const nextNum = this.sales().length + 1;
    const year = new Date().getFullYear();
    const order: SaleOrder = {
      ...data,
      id: this.createId('s'),
      number: `П-${year}-${String(nextNum).padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
    };

    this.sales.update((items) => [order, ...items]);

    // Deduct sold quantities from catalog stock.
    this.products.update((items) =>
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
    this.sales.update((items) =>
      items.map((item) => (item.id === id ? { ...item, status } : item)),
    );
    this.saveState();
  }

  deleteSale(id: string): void {
    this.sales.update((items) => items.filter((item) => item.id !== id));
    this.saveState();
  }

  addService(
    data: Omit<ServiceOrder, 'id' | 'number' | 'createdAt'>,
  ): ServiceOrder {
    const nextNum = this.services().length + 1;
    const year = new Date().getFullYear();
    const order: ServiceOrder = {
      ...data,
      id: this.createId('r'),
      number: `С-${year}-${String(nextNum).padStart(3, '0')}`,
      createdAt: new Date().toISOString(),
    };
    this.services.update((items) => [order, ...items]);
    this.saveState();
    return order;
  }

  updateService(
    id: string,
    patch: Omit<ServiceOrder, 'id' | 'number' | 'createdAt'>,
  ): void {
    this.services.update((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
    this.saveState();
  }

  updateServiceStatus(id: string, status: ServiceStatus): void {
    this.services.update((items) =>
      items.map((item) => (item.id === id ? { ...item, status } : item)),
    );
    this.saveState();
  }

  deleteService(id: string): void {
    this.services.update((items) => items.filter((item) => item.id !== id));
    this.saveState();
  }

  private createId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  }

  private loadState(): PersistedState {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (
          Array.isArray(parsed.products) &&
          Array.isArray(parsed.sales) &&
          Array.isArray(parsed.services)
        ) {
          return {
            products: parsed.products,
            sales: parsed.sales,
            services: parsed.services,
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
        products: this.products(),
        sales: this.sales(),
        services: this.services(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy errors.
    }
  }
}
