import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { AuthService } from './auth.service';
import { CrmStoreService, nextOrderNumber } from './crm-store.service';
import { calculateProductMarkup } from './models';
import { PermissionKey } from './permissions';
import { SupabaseService } from './supabase.service';

describe('CrmStoreService', () => {
  function setupStore(options?: {
    rpcHandler?: (name: string, args?: Record<string, unknown>) => unknown;
  }) {
    const productsDb: Record<string, unknown>[] = [
      {
        id: 'p-1',
        sku: '482910',
        name: 'SSD Samsung 980',
        category: 'Комплектуючі',
        cost_price: 3100,
        price: 3890,
        stock: 10,
        warranty_months: 36,
        description: 'NVMe',
      },
    ];
    const salesDb: Record<string, unknown>[] = [];
    const servicesDb: Record<string, unknown>[] = [];

    const rpc = vi.fn(async (name: string, args?: Record<string, unknown>) => {
      if (options?.rpcHandler) {
        return options.rpcHandler(name, args);
      }
      if (name === 'generate_unique_sku') {
        return { data: '739104', error: null };
      }
      if (name === 'check_sku_duplicate') {
        const sku = String(args?.['p_sku'] ?? '')
          .trim()
          .toLowerCase();
        const excludeId = args?.['p_exclude_product_id'];
        const found = productsDb.some(
          (p) => p['id'] !== excludeId && String(p['sku']).trim().toLowerCase() === sku,
        );
        return { data: found, error: null };
      }
      return { data: null, error: { message: `Unknown rpc ${name}` } };
    });

    const from = vi.fn((table: string) => {
      if (table === 'products') {
        return {
          select: () => ({
            order: async () => ({ data: productsDb, error: null }),
          }),
          insert: (row: Record<string, unknown>) => ({
            select: () => ({
              single: async () => {
                const inserted = { id: 'p-new', ...row };
                productsDb.unshift(inserted);
                return { data: inserted, error: null };
              },
            }),
          }),
          update: (patch: Record<string, unknown>) => ({
            eq: (_col: string, id: string) => ({
              select: () => ({
                single: async () => {
                  const idx = productsDb.findIndex((p) => p['id'] === id);
                  if (idx < 0) return { data: null, error: { message: 'Not found' } };
                  productsDb[idx] = { ...productsDb[idx], ...patch };
                  return { data: productsDb[idx], error: null };
                },
              }),
            }),
          }),
          delete: () => ({
            eq: async (_col: string, id: string) => {
              const idx = productsDb.findIndex((p) => p['id'] === id);
              if (idx >= 0) productsDb.splice(idx, 1);
              return { error: null };
            },
          }),
        };
      }
      if (table === 'sales') {
        return {
          select: () => ({
            order: async () => ({ data: salesDb, error: null }),
            eq: (_col: string, id: string) => ({
              single: async () => ({
                data: salesDb.find((s) => s['id'] === id) ?? null,
                error: null,
              }),
            }),
          }),
        };
      }
      if (table === 'services') {
        return {
          select: () => ({
            order: async () => ({ data: servicesDb, error: null }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    });

    const authStub = {
      isAuthenticated: () => true,
      hasPermission: (_p: PermissionKey) => true,
    };

    TestBed.configureTestingModule({
      providers: [
        { provide: SupabaseService, useValue: { client: { from, rpc } } },
        { provide: AuthService, useValue: authStub },
      ],
    });

    return { store: TestBed.inject(CrmStoreService), rpc };
  }

  it('loads data from Supabase and supports product CRUD', async () => {
    const { store } = setupStore();
    await store.loadAll();

    expect(store.products().length).toBe(1);
    expect(store.products()[0].sku).toBe('482910');

    const created = await store.addProduct({
      sku: '123456',
      name: 'Миша',
      category: 'Периферія',
      costPrice: 300,
      price: 500,
      stock: 5,
      warrantyMonths: 12,
      description: '',
    });
    expect(created.id).toBe('p-new');
    expect(store.products().length).toBe(2);

    const updated = await store.updateProduct(created.id, {
      sku: '123456',
      name: 'Миша Pro',
      category: 'Периферія',
      costPrice: 350,
      price: 600,
      stock: 4,
      warrantyMonths: 24,
      description: '',
    });
    expect(updated.name).toBe('Миша Pro');
    expect(updated.price).toBe(600);

    await store.deleteProduct(created.id);
    expect(store.products().length).toBe(1);
  });

  it('generates unique 6-digit SKU and checks duplicates via Supabase RPC', async () => {
    const { store, rpc } = setupStore();
    await store.loadAll();

    const sku = await store.generateUniqueSku();
    expect(sku).toBe('739104');
    expect(rpc).toHaveBeenCalledWith('generate_unique_sku');

    expect(await store.checkSkuDuplicateInDb('482910')).toBe(true);
    expect(await store.checkSkuDuplicateInDb('482910', 'p-1')).toBe(false);
    expect(await store.checkSkuDuplicateInDb('999999')).toBe(false);
    expect(await store.checkSkuDuplicateInDb('   ')).toBe(false);
  });

  it('calculates product markup amount and percentage accurately', () => {
    expect(calculateProductMarkup(1000, 1250)).toEqual({ amount: 250, percent: 25 });
    expect(calculateProductMarkup(1000, 1000)).toEqual({ amount: 0, percent: 0 });
    expect(calculateProductMarkup(1000, 800)).toEqual({ amount: -200, percent: -20 });
    expect(calculateProductMarkup(0, 500)).toEqual({ amount: 500, percent: null });
    expect(calculateProductMarkup(0, 0)).toEqual({ amount: 0, percent: null });
  });

  it('computes monotonic next order numbers', () => {
    expect(nextOrderNumber('П', [], 2026)).toBe('П-2026-001');
    expect(nextOrderNumber('П', ['П-2026-001', 'П-2026-005', 'П-2025-099'], 2026)).toBe(
      'П-2026-006',
    );
    expect(nextOrderNumber('С', ['С-2026-002', 'INVALID'], 2026)).toBe('С-2026-003');
  });
});
