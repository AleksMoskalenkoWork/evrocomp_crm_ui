import { Injectable, computed, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import {
  ActiveSaleStatus,
  ActiveServiceStatus,
  DeviceType,
  PaymentMethod,
  Product,
  ProductCategory,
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
import { SupabaseService } from './supabase.service';

interface ProductRow {
  readonly id: string;
  readonly sku: string;
  readonly name: string;
  readonly category: string;
  readonly cost_price: number | string;
  readonly price: number | string;
  readonly stock: number;
  readonly warranty_months: number;
  readonly description: string;
}

interface SaleItemRow {
  readonly product_id: string | null;
  readonly product_name: string;
  readonly sku: string;
  readonly qty: number;
  readonly price: number | string;
  readonly warranty_months: number;
}

interface SaleRow {
  readonly id: string;
  readonly number: string;
  readonly created_at: string;
  readonly customer_name: string;
  readonly customer_phone: string;
  readonly payment_method: string;
  readonly status: string;
  readonly previous_status: string | null;
  readonly discount: number | string;
  readonly total: number | string;
  readonly notes: string;
  readonly sale_items?: readonly SaleItemRow[];
}

interface ServiceRow {
  readonly id: string;
  readonly number: string;
  readonly created_at: string;
  readonly customer_name: string;
  readonly customer_phone: string;
  readonly device_type: string;
  readonly device_model: string;
  readonly serial_number: string;
  readonly issue_description: string;
  readonly diagnostics: string;
  readonly work_done: string;
  readonly estimated_cost: number | string;
  readonly status: string;
  readonly previous_status: string | null;
  readonly technician: string;
}

function toNumber(value: number | string | null | undefined): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : 0;
}

function mapProductRow(row: ProductRow): Product {
  const category: ProductCategory | '' =
    row.category === '' || !isProductCategory(row.category) ? '' : row.category;
  return {
    id: row.id,
    sku: row.sku ?? '',
    name: row.name ?? '',
    category,
    costPrice: Math.max(0, toNumber(row.cost_price)),
    price: Math.max(0, toNumber(row.price)),
    stock: Math.max(0, Math.floor(toNumber(row.stock))),
    warrantyMonths: Math.max(0, Math.floor(toNumber(row.warranty_months))),
    description: row.description ?? '',
  };
}

function mapSaleItemRow(row: SaleItemRow): SaleItem {
  return {
    productId: row.product_id ?? '',
    productName: row.product_name ?? '',
    sku: row.sku ?? '',
    qty: Math.max(0, Math.floor(toNumber(row.qty))),
    price: Math.max(0, toNumber(row.price)),
    warrantyMonths: Math.max(0, Math.floor(toNumber(row.warranty_months))),
  };
}

function mapSaleRow(row: SaleRow): SaleOrder {
  const paymentMethod: PaymentMethod = isPaymentMethod(row.payment_method)
    ? row.payment_method
    : 'Готівка';
  const status: SaleStatus = isSaleStatus(row.status) ? row.status : 'Нове';
  const previousStatus: ActiveSaleStatus | undefined =
    row.previous_status && isActiveSaleStatus(row.previous_status)
      ? row.previous_status
      : undefined;
  return {
    id: row.id,
    number: row.number,
    createdAt: row.created_at,
    customerName: row.customer_name ?? '',
    customerPhone: row.customer_phone ?? '',
    paymentMethod,
    status,
    ...(previousStatus ? { previousStatus } : {}),
    items: (row.sale_items ?? []).map(mapSaleItemRow),
    discount: Math.max(0, toNumber(row.discount)),
    total: Math.max(0, toNumber(row.total)),
    notes: row.notes ?? '',
  };
}

function mapServiceRow(row: ServiceRow): ServiceOrder {
  const deviceType: DeviceType = isDeviceType(row.device_type) ? row.device_type : 'Інше';
  const status: ServiceStatus = isServiceStatus(row.status) ? row.status : 'Прийнято';
  const previousStatus: ActiveServiceStatus | undefined =
    row.previous_status && isActiveServiceStatus(row.previous_status)
      ? row.previous_status
      : undefined;
  return {
    id: row.id,
    number: row.number,
    createdAt: row.created_at,
    customerName: row.customer_name ?? '',
    customerPhone: row.customer_phone ?? '',
    deviceType,
    deviceModel: row.device_model ?? '',
    serialNumber: row.serial_number ?? '',
    issueDescription: row.issue_description ?? '',
    diagnostics: row.diagnostics ?? '',
    workDone: row.work_done ?? '',
    estimatedCost: Math.max(0, toNumber(row.estimated_cost)),
    status,
    ...(previousStatus ? { previousStatus } : {}),
    technician: row.technician ?? '',
  };
}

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
  private readonly supabase = inject(SupabaseService).client;
  private readonly auth = inject(AuthService);

  private readonly _products = signal<readonly Product[]>([]);
  private readonly _sales = signal<readonly SaleOrder[]>([]);
  private readonly _services = signal<readonly ServiceOrder[]>([]);
  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);

  readonly products = this._products.asReadonly();
  readonly sales = this._sales.asReadonly();
  readonly services = this._services.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();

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

  clear(): void {
    this._products.set([]);
    this._sales.set([]);
    this._services.set([]);
    this._error.set(null);
    this._loading.set(false);
  }

  async loadAll(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      this.clear();
      return;
    }

    this._loading.set(true);
    this._error.set(null);

    try {
      const tasks: Promise<void>[] = [];

      if (this.auth.hasPermission('catalog.view') || this.auth.hasPermission('sales.create')) {
        tasks.push(this.loadProducts());
      } else {
        this._products.set([]);
      }

      if (this.auth.hasPermission('sales.view') || this.auth.hasPermission('archive.view')) {
        tasks.push(this.loadSales());
      } else {
        this._sales.set([]);
      }

      if (this.auth.hasPermission('service.view') || this.auth.hasPermission('archive.view')) {
        tasks.push(this.loadServices());
      } else {
        this._services.set([]);
      }

      await Promise.all(tasks);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Помилка завантаження даних із бази.';
      this._error.set(message);
    } finally {
      this._loading.set(false);
    }
  }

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

  async checkSkuDuplicateInDb(sku: string, excludeProductId?: string): Promise<boolean> {
    const normalized = sku.trim();
    if (!normalized) {
      return false;
    }
    const { data, error } = await this.supabase.rpc('check_sku_duplicate', {
      p_sku: normalized,
      p_exclude_product_id: excludeProductId ?? null,
    });
    if (error) {
      throw new Error(error.message || 'Не вдалося перевірити унікальність артикула.');
    }
    return Boolean(data);
  }

  async generateUniqueSku(): Promise<string> {
    const { data, error } = await this.supabase.rpc('generate_unique_sku');
    if (error || typeof data !== 'string' || !/^\d{6}$/.test(data)) {
      throw new Error(error?.message ?? 'Не вдалося згенерувати унікальний артикул у базі даних.');
    }
    return data;
  }

  async addProduct(data: Omit<Product, 'id'>): Promise<Product> {
    const { data: inserted, error } = await this.supabase
      .from('products')
      .insert({
        sku: data.sku.trim(),
        name: data.name.trim(),
        category: data.category,
        cost_price: data.costPrice,
        price: data.price,
        stock: data.stock,
        warranty_months: data.warrantyMonths,
        description: data.description.trim(),
      })
      .select(
        'id, sku, name, category, cost_price, price, stock, warranty_months, description',
      )
      .single();

    if (error || !inserted) {
      if (error?.code === '23505') {
        throw new Error('Товар із таким артикулом уже існує в базі даних.');
      }
      throw new Error(error?.message ?? 'Не вдалося додати товар.');
    }

    const product = mapProductRow(inserted as ProductRow);
    this._products.update((items) => [product, ...items]);
    return product;
  }

  async updateProduct(id: string, patch: Omit<Product, 'id'>): Promise<Product> {
    const { data: updated, error } = await this.supabase
      .from('products')
      .update({
        sku: patch.sku.trim(),
        name: patch.name.trim(),
        category: patch.category,
        cost_price: patch.costPrice,
        price: patch.price,
        stock: patch.stock,
        warranty_months: patch.warrantyMonths,
        description: patch.description.trim(),
      })
      .eq('id', id)
      .select(
        'id, sku, name, category, cost_price, price, stock, warranty_months, description',
      )
      .single();

    if (error || !updated) {
      if (error?.code === '23505') {
        throw new Error('Товар із таким артикулом уже існує в базі даних.');
      }
      throw new Error(error?.message ?? 'Не вдалося оновити товар.');
    }

    const product = mapProductRow(updated as ProductRow);
    this._products.update((items) => items.map((item) => (item.id === id ? product : item)));
    return product;
  }

  async deleteProduct(id: string): Promise<void> {
    const { error } = await this.supabase.from('products').delete().eq('id', id);
    if (error) {
      throw new Error(error.message || 'Не вдалося видалити товар.');
    }
    this._products.update((items) => items.filter((item) => item.id !== id));
  }

  async addSale(data: Omit<SaleOrder, 'id' | 'number' | 'createdAt'>): Promise<SaleOrder> {
    const itemsPayload = data.items.map((item) => ({
      product_id: item.productId,
      qty: item.qty,
    }));

    const { data: saleId, error } = await this.supabase.rpc('create_sale', {
      p_customer_name: data.customerName.trim(),
      p_customer_phone: data.customerPhone.trim(),
      p_payment_method: data.paymentMethod,
      p_discount: Math.max(0, data.discount),
      p_notes: data.notes.trim(),
      p_items: itemsPayload,
    });

    if (error || typeof saleId !== 'string') {
      throw new Error(error?.message ?? 'Не вдалося оформити продаж.');
    }

    const [createdOrder] = await Promise.all([this.fetchSaleById(saleId), this.loadProducts()]);
    this._sales.update((items) => [createdOrder, ...items.filter((i) => i.id !== createdOrder.id)]);
    return createdOrder;
  }

  async updateSaleStatus(id: string, status: SaleStatus): Promise<SaleOrder> {
    const current = this._sales().find((item) => item.id === id);
    let previousStatus: ActiveSaleStatus | null = null;
    if (status === 'Архів') {
      previousStatus =
        current && current.status !== 'Архів'
          ? current.status
          : (current?.previousStatus ?? 'Виконано');
    }

    const { data: updated, error } = await this.supabase
      .from('sales')
      .update({
        status,
        previous_status: previousStatus,
      })
      .eq('id', id)
      .select(
        'id, number, created_at, customer_name, customer_phone, payment_method, status, previous_status, discount, total, notes, sale_items(product_id, product_name, sku, qty, price, warranty_months)',
      )
      .single();

    if (error || !updated) {
      throw new Error(error?.message ?? 'Не вдалося оновити статус замовлення.');
    }

    const order = mapSaleRow(updated as SaleRow);
    this._sales.update((items) => items.map((item) => (item.id === id ? order : item)));
    return order;
  }

  async archiveSale(id: string): Promise<SaleOrder | null> {
    const target = this._sales().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    return this.updateSaleStatus(id, 'Архів');
  }

  async restoreSale(id: string): Promise<SaleOrder | null> {
    const target = this._sales().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    const restoredStatus: ActiveSaleStatus = target.previousStatus ?? 'Виконано';
    return this.updateSaleStatus(id, restoredStatus);
  }

  async deleteSale(id: string): Promise<void> {
    const { error } = await this.supabase.from('sales').delete().eq('id', id);
    if (error) {
      throw new Error(error.message || 'Не вдалося видалити замовлення.');
    }
    this._sales.update((items) => items.filter((item) => item.id !== id));
  }

  async addService(
    data: Omit<ServiceOrder, 'id' | 'number' | 'createdAt'>,
  ): Promise<ServiceOrder> {
    const { data: serviceId, error } = await this.supabase.rpc('create_service', {
      p_customer_name: data.customerName.trim(),
      p_customer_phone: data.customerPhone.trim(),
      p_device_type: data.deviceType,
      p_device_model: data.deviceModel.trim(),
      p_serial_number: data.serialNumber.trim(),
      p_issue_description: data.issueDescription.trim(),
      p_diagnostics: data.diagnostics.trim(),
      p_work_done: data.workDone.trim(),
      p_estimated_cost: Math.max(0, data.estimatedCost),
      p_status: data.status,
      p_technician: data.technician.trim(),
    });

    if (error || typeof serviceId !== 'string') {
      throw new Error(error?.message ?? 'Не вдалося створити сервісну заявку.');
    }

    const order = await this.fetchServiceById(serviceId);
    this._services.update((items) => [order, ...items.filter((i) => i.id !== order.id)]);
    return order;
  }

  async updateService(
    id: string,
    patch: Omit<ServiceOrder, 'id' | 'number' | 'createdAt'>,
  ): Promise<ServiceOrder> {
    const { data: updated, error } = await this.supabase
      .from('services')
      .update({
        customer_name: patch.customerName.trim(),
        customer_phone: patch.customerPhone.trim(),
        device_type: patch.deviceType,
        device_model: patch.deviceModel.trim(),
        serial_number: patch.serialNumber.trim(),
        issue_description: patch.issueDescription.trim(),
        diagnostics: patch.diagnostics.trim(),
        work_done: patch.workDone.trim(),
        estimated_cost: Math.max(0, patch.estimatedCost),
        status: patch.status,
        technician: patch.technician.trim(),
      })
      .eq('id', id)
      .select(
        'id, number, created_at, customer_name, customer_phone, device_type, device_model, serial_number, issue_description, diagnostics, work_done, estimated_cost, status, previous_status, technician',
      )
      .single();

    if (error || !updated) {
      throw new Error(error?.message ?? 'Не вдалося оновити сервісну заявку.');
    }

    const order = mapServiceRow(updated as ServiceRow);
    this._services.update((items) => items.map((item) => (item.id === id ? order : item)));
    return order;
  }

  async updateServiceStatus(id: string, status: ServiceStatus): Promise<ServiceOrder> {
    const current = this._services().find((item) => item.id === id);
    let previousStatus: ActiveServiceStatus | null = null;
    if (status === 'Архів') {
      previousStatus =
        current && current.status !== 'Архів'
          ? current.status
          : (current?.previousStatus ?? 'Видано');
    }

    const { data: updated, error } = await this.supabase
      .from('services')
      .update({
        status,
        previous_status: previousStatus,
      })
      .eq('id', id)
      .select(
        'id, number, created_at, customer_name, customer_phone, device_type, device_model, serial_number, issue_description, diagnostics, work_done, estimated_cost, status, previous_status, technician',
      )
      .single();

    if (error || !updated) {
      throw new Error(error?.message ?? 'Не вдалося оновити статус заявки.');
    }

    const order = mapServiceRow(updated as ServiceRow);
    this._services.update((items) => items.map((item) => (item.id === id ? order : item)));
    return order;
  }

  async archiveService(id: string): Promise<ServiceOrder | null> {
    const target = this._services().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    return this.updateServiceStatus(id, 'Архів');
  }

  async restoreService(id: string): Promise<ServiceOrder | null> {
    const target = this._services().find((item) => item.id === id);
    if (!target) {
      return null;
    }
    const restoredStatus: ActiveServiceStatus = target.previousStatus ?? 'Видано';
    return this.updateServiceStatus(id, restoredStatus);
  }

  async deleteService(id: string): Promise<void> {
    const { error } = await this.supabase.from('services').delete().eq('id', id);
    if (error) {
      throw new Error(error.message || 'Не вдалося видалити сервісну заявку.');
    }
    this._services.update((items) => items.filter((item) => item.id !== id));
  }

  private async loadProducts(): Promise<void> {
    const { data, error } = await this.supabase
      .from('products')
      .select('id, sku, name, category, cost_price, price, stock, warranty_months, description')
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message || 'Не вдалося завантажити каталог товарів.');
    }
    this._products.set((data ?? []).map((row) => mapProductRow(row as ProductRow)));
  }

  private async loadSales(): Promise<void> {
    const { data, error } = await this.supabase
      .from('sales')
      .select(
        'id, number, created_at, customer_name, customer_phone, payment_method, status, previous_status, discount, total, notes, sale_items(product_id, product_name, sku, qty, price, warranty_months)',
      )
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message || 'Не вдалося завантажити продажі.');
    }
    this._sales.set((data ?? []).map((row) => mapSaleRow(row as SaleRow)));
  }

  private async fetchSaleById(id: string): Promise<SaleOrder> {
    const { data, error } = await this.supabase
      .from('sales')
      .select(
        'id, number, created_at, customer_name, customer_phone, payment_method, status, previous_status, discount, total, notes, sale_items(product_id, product_name, sku, qty, price, warranty_months)',
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Не вдалося завантажити створене замовлення.');
    }
    return mapSaleRow(data as SaleRow);
  }

  private async loadServices(): Promise<void> {
    const { data, error } = await this.supabase
      .from('services')
      .select(
        'id, number, created_at, customer_name, customer_phone, device_type, device_model, serial_number, issue_description, diagnostics, work_done, estimated_cost, status, previous_status, technician',
      )
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message || 'Не вдалося завантажити сервісні заявки.');
    }
    this._services.set((data ?? []).map((row) => mapServiceRow(row as ServiceRow)));
  }

  private async fetchServiceById(id: string): Promise<ServiceOrder> {
    const { data, error } = await this.supabase
      .from('services')
      .select(
        'id, number, created_at, customer_name, customer_phone, device_type, device_model, serial_number, issue_description, diagnostics, work_done, estimated_cost, status, previous_status, technician',
      )
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'Не вдалося завантажити створену заявку.');
    }
    return mapServiceRow(data as ServiceRow);
  }
}
