import { Page, Route } from '@playwright/test';

export const SUPABASE_URL_MATCH = /https:\/\/tbaqszeyvktgkmvsvhhq\.supabase\.co\/.*/;

export interface MockUser {
  id: string;
  email: string;
  password: string;
  first_name: string;
  last_name: string;
  role: 'admin' | 'manager' | 'technician' | 'staff';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MockProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  cost_price: number;
  price: number;
  stock: number;
  warranty_months: number;
  description: string;
  created_at: string;
}

export interface MockSaleItem {
  product_id: string | null;
  product_name: string;
  sku: string;
  qty: number;
  price: number;
  warranty_months: number;
}

export interface MockSale {
  id: string;
  number: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  payment_method: string;
  status: string;
  previous_status: string | null;
  discount: number;
  total: number;
  notes: string;
  sale_items: MockSaleItem[];
}

export interface MockService {
  id: string;
  number: string;
  created_at: string;
  customer_name: string;
  customer_phone: string;
  device_type: string;
  device_model: string;
  serial_number: string;
  issue_description: string;
  diagnostics: string;
  work_done: string;
  estimated_cost: number;
  status: string;
  previous_status: string | null;
  technician: string;
}

export interface MockOverride {
  user_id: string;
  permission: string;
  granted: boolean;
}

export interface SeedCrmState {
  readonly products?: readonly Partial<MockProduct>[];
  readonly sales?: readonly Partial<MockSale>[];
  readonly services?: readonly Partial<MockService>[];
  readonly users?: readonly Partial<MockUser>[];
  readonly overrides?: readonly MockOverride[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMockUserRole(value: unknown): value is MockUser['role'] {
  return value === 'admin' || value === 'manager' || value === 'technician' || value === 'staff';
}

function parseJsonRecord(raw: string | null): Record<string, unknown> {
  if (!raw) {
    return {};
  }
  const parsed: unknown = JSON.parse(raw);
  return isRecord(parsed) ? parsed : {};
}

export const DEFAULT_ORDER_YEAR = new Date().getFullYear();

export function formatOrderNumber(
  prefix: 'П' | 'С',
  seq: number,
  year = DEFAULT_ORDER_YEAR,
): string {
  return `${prefix}-${year}-${String(seq).padStart(3, '0')}`;
}

function currentMonthIso(hour: number, minute: number): string {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), 1, hour, minute, 0, 0).toISOString();
}

function normalizeSeedSale(s: Partial<MockSale>, idx: number): MockSale {
  return {
    id: s.id ?? `s-seed-${idx}`,
    number: s.number ?? formatOrderNumber('П', idx + 1),
    created_at: s.created_at ?? new Date().toISOString(),
    customer_name: s.customer_name ?? '',
    customer_phone: s.customer_phone ?? '',
    payment_method: s.payment_method ?? 'Готівка',
    status: s.status ?? 'Нове',
    previous_status: s.previous_status ?? null,
    discount: s.discount ?? 0,
    total: s.total ?? 0,
    notes: s.notes ?? '',
    sale_items: s.sale_items ? s.sale_items.map((item) => ({ ...item })) : [],
  };
}

function normalizeSeedService(s: Partial<MockService>, idx: number): MockService {
  return {
    id: s.id ?? `srv-seed-${idx}`,
    number: s.number ?? formatOrderNumber('С', idx + 1),
    created_at: s.created_at ?? new Date().toISOString(),
    customer_name: s.customer_name ?? '',
    customer_phone: s.customer_phone ?? '',
    device_type: s.device_type ?? 'Ноутбук',
    device_model: s.device_model ?? '',
    serial_number: s.serial_number ?? '',
    issue_description: s.issue_description ?? '',
    diagnostics: s.diagnostics ?? '',
    work_done: s.work_done ?? '',
    estimated_cost: s.estimated_cost ?? 0,
    status: s.status ?? 'Прийнято',
    previous_status: s.previous_status ?? null,
    technician: s.technician ?? '',
  };
}

function parseOverridesList(raw: unknown): MockOverride[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const result: MockOverride[] = [];
  for (const item of raw) {
    if (isRecord(item) && typeof item['permission'] === 'string') {
      result.push({
        user_id: '',
        permission: item['permission'],
        granted: Boolean(item['granted']),
      });
    }
  }
  return result;
}

const ROLE_PERMISSIONS: ReadonlyArray<{ role: string; permission: string }> = [
  ...[
    'catalog.view',
    'catalog.create',
    'catalog.edit',
    'catalog.delete',
    'catalog.view_cost',
    'sales.view',
    'sales.create',
    'sales.edit_status',
    'sales.archive',
    'sales.print',
    'service.view',
    'service.create',
    'service.edit',
    'service.archive',
    'service.print',
    'archive.view',
    'archive.restore',
    'archive.delete',
    'archive.print',
    'admin.manage',
  ].map((permission) => ({ role: 'admin', permission })),
  ...[
    'catalog.view',
    'catalog.create',
    'catalog.edit',
    'catalog.delete',
    'catalog.view_cost',
    'sales.view',
    'sales.create',
    'sales.edit_status',
    'sales.archive',
    'sales.print',
    'service.view',
    'service.create',
    'service.edit',
    'service.archive',
    'service.print',
    'archive.view',
    'archive.restore',
    'archive.print',
  ].map((permission) => ({ role: 'manager', permission })),
  ...[
    'catalog.view',
    'service.view',
    'service.create',
    'service.edit',
    'service.archive',
    'service.print',
    'archive.view',
    'archive.print',
  ].map((permission) => ({ role: 'technician', permission })),
  ...[
    'catalog.view',
    'sales.view',
    'sales.create',
    'sales.print',
    'service.view',
    'service.create',
    'service.print',
  ].map((permission) => ({ role: 'staff', permission })),
];

function createDefaultProducts(): MockProduct[] {
  return [
    {
      id: 'p-1',
      sku: 'NB-LEN-15',
      name: 'Ноутбук Lenovo IdeaPad Slim 3 15.6"',
      category: 'Ноутбуки',
      cost_price: 17900,
      price: 21490,
      stock: 4,
      warranty_months: 12,
      description: 'Ryzen 5 7520U, 16 ГБ RAM, SSD 512 ГБ, FHD IPS',
      created_at: '2026-12-20T10:00:00.000Z',
    },
    {
      id: 'p-2',
      sku: 'SSD-SAM-1TB',
      name: 'SSD Samsung 980 NVMe 1TB',
      category: 'Комплектуючі',
      cost_price: 3100,
      price: 3890,
      stock: 11,
      warranty_months: 36,
      description: 'M.2 PCIe 3.0 x4, читання до 3500 МБ/с',
      created_at: '2026-12-19T10:00:00.000Z',
    },
    {
      id: 'p-3',
      sku: 'MON-DEL-24',
      name: 'Монітор Dell S2421HN 23.8" IPS',
      category: 'Монітори',
      cost_price: 5100,
      price: 6250,
      stock: 3,
      warranty_months: 24,
      description: 'Full HD, 75 Гц, 2x HDMI, AMD FreeSync',
      created_at: '2026-12-18T10:00:00.000Z',
    },
    {
      id: 'p-4',
      sku: 'RAM-KIN-16',
      name: 'Оперативна памʼять Kingston Fury DDR4 16GB',
      category: 'Комплектуючі',
      cost_price: 1350,
      price: 1790,
      stock: 14,
      warranty_months: 60,
      description: '3200 МГц, CL16, радіатор охолодження',
      created_at: '2026-12-17T10:00:00.000Z',
    },
    {
      id: 'p-5',
      sku: 'MOU-LOG-M185',
      name: 'Миша Logitech M185 Wireless',
      category: 'Периферія',
      cost_price: 410,
      price: 599,
      stock: 18,
      warranty_months: 12,
      description: 'Бездротова 2.4 ГГц, USB-приймач, сіра',
      created_at: '2026-12-16T10:00:00.000Z',
    },
    {
      id: 'p-6',
      sku: 'ROU-TPL-AX23',
      name: 'Роутер TP-Link Archer AX23 Wi-Fi 6',
      category: 'Мережеве обладнання',
      cost_price: 1820,
      price: 2299,
      stock: 2,
      warranty_months: 24,
      description: 'AX1800, гігабітні порти, 4 антени',
      created_at: '2026-12-15T10:00:00.000Z',
    },
  ];
}

function createDefaultSales(): MockSale[] {
  return [
    {
      id: 's-1',
      number: formatOrderNumber('П', 1),
      created_at: currentMonthIso(11, 30),
      customer_name: 'Коваленко Олександр',
      customer_phone: '+380 67 451 22 10',
      payment_method: 'Картка',
      status: 'Оплачено',
      previous_status: null,
      discount: 0,
      total: 4489,
      notes: 'Потрібна копія товарного чеку.',
      sale_items: [
        {
          product_id: 'p-2',
          product_name: 'SSD Samsung 980 NVMe 1TB',
          sku: 'SSD-SAM-1TB',
          qty: 1,
          price: 3890,
          warranty_months: 36,
        },
        {
          product_id: 'p-5',
          product_name: 'Миша Logitech M185 Wireless',
          sku: 'MOU-LOG-M185',
          qty: 1,
          price: 599,
          warranty_months: 12,
        },
      ],
    },
    {
      id: 's-2',
      number: formatOrderNumber('П', 2),
      created_at: currentMonthIso(15, 10),
      customer_name: 'ТОВ "Смарт Офіс"',
      customer_phone: '+380 50 901 33 44',
      payment_method: 'Безготівковий',
      status: 'Архів',
      previous_status: null,
      discount: 500,
      total: 12000,
      notes: 'Видаткова накладна підписана.',
      sale_items: [
        {
          product_id: 'p-3',
          product_name: 'Монітор Dell S2421HN 23.8" IPS',
          sku: 'MON-DEL-24',
          qty: 2,
          price: 6250,
          warranty_months: 24,
        },
      ],
    },
  ];
}

function createDefaultServices(): MockService[] {
  return [
    {
      id: 'r-1',
      number: formatOrderNumber('С', 1),
      created_at: currentMonthIso(9, 45),
      customer_name: 'Мельник Ірина',
      customer_phone: '+380 93 214 88 05',
      device_type: 'Ноутбук',
      device_model: 'ASUS VivoBook 15 X515',
      serial_number: 'M8N0CV123456',
      issue_description: 'Сильно гріється та шумить вентилятор під час роботи.',
      diagnostics: 'Висохла термопаста, забруднена система охолодження.',
      work_done: 'Чистка СО, заміна термопасти Arctic MX-4, стрес-тест.',
      estimated_cost: 950,
      status: 'В роботі',
      previous_status: null,
      technician: 'Бондар Сергій',
    },
    {
      id: 'r-2',
      number: formatOrderNumber('С', 2),
      created_at: currentMonthIso(14, 20),
      customer_name: 'Ткаченко Дмитро',
      customer_phone: '+380 63 778 19 02',
      device_type: 'Стаціонарний ПК',
      device_model: 'Custom PC (i5-12400F / RTX 3060)',
      serial_number: 'PC-2024-882',
      issue_description: 'Не вмикається після стрибка напруги.',
      diagnostics: 'Несправний блок живлення 650W.',
      work_done: 'Заміна БЖ, перевірка материнської плати та накопичувачів.',
      estimated_cost: 2650,
      status: 'Архів',
      previous_status: null,
      technician: 'Бондар Сергій',
    },
  ];
}

function createFakeJwt(user: MockUser): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      role: 'authenticated',
      exp: Math.floor(Date.now() / 1000) + 86400,
    }),
  ).toString('base64url');
  return `${header}.${payload}.sig`;
}

function parseEqFilter(value: string | null): string | null {
  if (!value || !value.startsWith('eq.')) {
    return null;
  }
  return decodeURIComponent(value.slice(3));
}

function nextSeqNumber(prefix: 'П' | 'С', numbers: string[]): string {
  const year = new Date().getFullYear();
  const re = new RegExp(`^${prefix}-${year}-(\\d+)$`);
  let max = 0;
  for (const n of numbers) {
    const m = re.exec(n);
    if (m) max = Math.max(max, Number.parseInt(m[1], 10));
  }
  return `${prefix}-${year}-${String(max + 1).padStart(3, '0')}`;
}

function buildJson(route: Route, body: unknown, status = 200) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': 'GET, POST, PATCH, PUT, DELETE, OPTIONS',
    },
    body: JSON.stringify(body),
  });
}

export interface MockSupabaseController {
  readonly users: MockUser[];
  readonly products: MockProduct[];
  readonly sales: MockSale[];
  readonly services: MockService[];
  readonly overrides: MockOverride[];
  resetData(state: SeedCrmState): void;
}

export async function installSupabaseMock(
  page: Page,
  initial?: SeedCrmState,
): Promise<MockSupabaseController> {
  let seq = 100;
  const users: MockUser[] = [
    {
      id: 'u-admin',
      email: 'admin@evrocomp.ua',
      password: '111111',
      first_name: 'Адміністратор',
      last_name: 'Єврокомп',
      role: 'admin',
      is_active: true,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    },
  ];
  const overrides: MockOverride[] = [...(initial?.overrides ?? [])];
  const products: MockProduct[] = initial?.products
    ? initial.products.map((p, idx) => ({
        id: p.id ?? `p-seed-${idx}`,
        sku: p.sku ?? '',
        name: p.name ?? '',
        category: p.category ?? '',
        cost_price: p.cost_price ?? 0,
        price: p.price ?? 0,
        stock: p.stock ?? 0,
        warranty_months: p.warranty_months ?? 0,
        description: p.description ?? '',
        created_at: p.created_at ?? '2026-12-20T00:00:00.000Z',
      }))
    : createDefaultProducts();

  const sales: MockSale[] = initial?.sales
    ? initial.sales.map(normalizeSeedSale)
    : createDefaultSales();

  const services: MockService[] = initial?.services
    ? initial.services.map(normalizeSeedService)
    : createDefaultServices();

  if (initial?.users) {
    for (const u of initial.users) {
      users.push({
        id: u.id ?? `u-${++seq}`,
        email: u.email ?? `user${seq}@evrocomp.ua`,
        password: u.password ?? '111111',
        first_name: u.first_name ?? '',
        last_name: u.last_name ?? '',
        role: u.role ?? 'staff',
        is_active: u.is_active ?? true,
        created_at: u.created_at ?? new Date().toISOString(),
        updated_at: u.updated_at ?? new Date().toISOString(),
      });
    }
  }

  function findUserFromAuthHeader(req: ReturnType<Route['request']>): MockUser | null {
    const auth = req.headers()['authorization'] ?? '';
    if (!auth.startsWith('Bearer ')) return null;
    const token = auth.slice(7);
    const parts = token.split('.');
    if (parts.length < 2) return null;
    try {
      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
        sub?: string;
      };
      return users.find((u) => u.id === payload.sub) ?? null;
    } catch {
      return null;
    }
  }

  function userProfileJson(u: MockUser) {
    return {
      id: u.id,
      email: u.email,
      first_name: u.first_name,
      last_name: u.last_name,
      role: u.role,
      is_active: u.is_active,
      created_at: u.created_at,
      updated_at: u.updated_at,
    };
  }

  await page.route(SUPABASE_URL_MATCH, async (route) => {
    const req = route.request();
    const method = req.method();
    if (method === 'OPTIONS') {
      return buildJson(route, {}, 200);
    }

    const url = new URL(req.url());
    const pathname = url.pathname;
    const accept = req.headers()['accept'] ?? '';
    const wantsObject = accept.includes('application/vnd.pgrst.object+json');
    const body = parseJsonRecord(req.postData());

    // AUTH endpoints
    if (pathname === '/auth/v1/token' && method === 'POST') {
      const email = String(body['email'] ?? '')
        .trim()
        .toLowerCase();
      const password = String(body['password'] ?? '');
      const user = users.find((u) => u.email.toLowerCase() === email && u.password === password);
      if (!user) {
        return buildJson(
          route,
          {
            error: 'invalid_grant',
            error_description: 'Invalid login credentials',
            msg: 'Invalid login credentials',
          },
          400,
        );
      }
      const token = createFakeJwt(user);
      return buildJson(route, {
        access_token: token,
        token_type: 'bearer',
        expires_in: 86400,
        expires_at: Math.floor(Date.now() / 1000) + 86400,
        refresh_token: `refresh-${user.id}`,
        user: {
          id: user.id,
          aud: 'authenticated',
          role: 'authenticated',
          email: user.email,
          user_metadata: { first_name: user.first_name, last_name: user.last_name },
        },
      });
    }

    if (pathname === '/auth/v1/logout' && method === 'POST') {
      return buildJson(route, {});
    }

    if (pathname === '/auth/v1/user') {
      const user = findUserFromAuthHeader(req);
      if (!user) return buildJson(route, { message: 'Unauthorized' }, 401);
      if (method === 'PUT' && typeof body['password'] === 'string') {
        user.password = body['password'];
      }
      return buildJson(route, {
        id: user.id,
        aud: 'authenticated',
        role: 'authenticated',
        email: user.email,
        user_metadata: { first_name: user.first_name, last_name: user.last_name },
      });
    }

    // EDGE FUNCTION: admin-users
    if (pathname === '/functions/v1/admin-users' && method === 'POST') {
      const caller = findUserFromAuthHeader(req);
      if (!caller || !caller.is_active || caller.role !== 'admin') {
        return buildJson(route, { error: 'Недостатньо прав' }, 403);
      }
      const action = String(body['action'] ?? '');
      if (action === 'create') {
        const email = String(body['email'] ?? '')
          .trim()
          .toLowerCase();
        if (users.some((u) => u.email.toLowerCase() === email)) {
          return buildJson(route, { error: 'Користувач із таким email уже існує' }, 400);
        }
        const newUser: MockUser = {
          id: `u-${++seq}`,
          email,
          password: String(body['password'] ?? ''),
          first_name: String(body['firstName'] ?? '').trim(),
          last_name: String(body['lastName'] ?? '').trim(),
          role: isMockUserRole(body['role']) ? body['role'] : 'staff',
          is_active: body['isActive'] !== false,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };
        users.unshift(newUser);
        for (const o of parseOverridesList(body['overrides'])) {
          overrides.push({ user_id: newUser.id, permission: o.permission, granted: o.granted });
        }
        return buildJson(route, { userId: newUser.id }, 201);
      }
      if (action === 'update') {
        const target = users.find((u) => u.id === body['userId']);
        if (!target) return buildJson(route, { error: 'Користувача не знайдено' }, 404);
        target.first_name = String(body['firstName'] ?? target.first_name).trim();
        target.last_name = String(body['lastName'] ?? target.last_name).trim();
        target.role = isMockUserRole(body['role']) ? body['role'] : target.role;
        target.is_active = Boolean(body['isActive']);
        target.updated_at = new Date().toISOString();
        if (typeof body['password'] === 'string' && body['password']) {
          target.password = body['password'];
        }
        if (Array.isArray(body['overrides'])) {
          for (let i = overrides.length - 1; i >= 0; i--) {
            if (overrides[i].user_id === target.id) overrides.splice(i, 1);
          }
          for (const o of parseOverridesList(body['overrides'])) {
            overrides.push({ user_id: target.id, permission: o.permission, granted: o.granted });
          }
        }
        return buildJson(route, { userId: target.id });
      }
      if (action === 'delete') {
        const idx = users.findIndex((u) => u.id === body['userId']);
        if (idx >= 0) users.splice(idx, 1);
        return buildJson(route, { deleted: true });
      }
      return buildJson(route, { error: 'Невідома дія' }, 400);
    }

    // RPC endpoints
    if (pathname === '/rest/v1/rpc/generate_unique_sku' && method === 'POST') {
      const existing = new Set<string>();
      for (const p of products) if (p.sku.trim()) existing.add(p.sku.trim().toLowerCase());
      for (const s of sales) {
        for (const it of s.sale_items) if (it.sku.trim()) existing.add(it.sku.trim().toLowerCase());
      }
      let candidate = '482910';
      for (let i = 0; i < 100; i++) {
        const next = String(100000 + Math.floor(Math.random() * 900000));
        if (!existing.has(next)) {
          candidate = next;
          break;
        }
      }
      return buildJson(route, candidate);
    }

    if (pathname === '/rest/v1/rpc/check_sku_duplicate' && method === 'POST') {
      const sku = String(body['p_sku'] ?? '')
        .trim()
        .toLowerCase();
      const excludeId = body['p_exclude_product_id'];
      const found =
        sku !== '' &&
        products.some((p) => p.id !== excludeId && p.sku.trim().toLowerCase() === sku);
      return buildJson(route, found);
    }

    if (pathname === '/rest/v1/rpc/create_sale' && method === 'POST') {
      const rawItems = (body['p_items'] as { product_id: string; qty: number }[]) ?? [];
      let subtotal = 0;
      const saleItems: MockSaleItem[] = [];
      for (const item of rawItems) {
        const product = products.find((p) => p.id === item.product_id);
        if (!product) return buildJson(route, { message: 'Товар не знайдено' }, 400);
        if (product.stock < item.qty) {
          return buildJson(route, { message: `Недостатньо товару на складі` }, 400);
        }
        product.stock -= item.qty;
        subtotal += product.price * item.qty;
        saleItems.push({
          product_id: product.id,
          product_name: product.name || product.sku || 'Без назви',
          sku: product.sku,
          qty: item.qty,
          price: product.price,
          warranty_months: product.warranty_months,
        });
      }
      const discount = Math.min(subtotal, Math.max(0, Number(body['p_discount']) || 0));
      const newSale: MockSale = {
        id: `s-${++seq}`,
        number: nextSeqNumber(
          'П',
          sales.map((s) => s.number),
        ),
        created_at: new Date().toISOString(),
        customer_name: String(body['p_customer_name'] ?? '').trim(),
        customer_phone: String(body['p_customer_phone'] ?? '').trim(),
        payment_method: String(body['p_payment_method'] ?? 'Готівка'),
        status: 'Нове',
        previous_status: null,
        discount,
        total: Math.max(0, subtotal - discount),
        notes: String(body['p_notes'] ?? '').trim(),
        sale_items: saleItems,
      };
      sales.unshift(newSale);
      return buildJson(route, newSale.id);
    }

    if (pathname === '/rest/v1/rpc/create_service' && method === 'POST') {
      const newService: MockService = {
        id: `r-${++seq}`,
        number: nextSeqNumber(
          'С',
          services.map((s) => s.number),
        ),
        created_at: new Date().toISOString(),
        customer_name: String(body['p_customer_name'] ?? '').trim(),
        customer_phone: String(body['p_customer_phone'] ?? '').trim(),
        device_type: String(body['p_device_type'] ?? 'Інше'),
        device_model: String(body['p_device_model'] ?? '').trim(),
        serial_number: String(body['p_serial_number'] ?? '').trim(),
        issue_description: String(body['p_issue_description'] ?? '').trim(),
        diagnostics: String(body['p_diagnostics'] ?? '').trim(),
        work_done: String(body['p_work_done'] ?? '').trim(),
        estimated_cost: Math.max(0, Number(body['p_estimated_cost']) || 0),
        status: String(body['p_status'] ?? 'Прийнято'),
        previous_status: null,
        technician: String(body['p_technician'] ?? '').trim(),
      };
      services.unshift(newService);
      return buildJson(route, newService.id);
    }

    // REST tables
    if (pathname === '/rest/v1/profiles') {
      const idFilter = parseEqFilter(url.searchParams.get('id'));
      if (method === 'GET') {
        const rows = idFilter ? users.filter((u) => u.id === idFilter) : users;
        const data = rows.map(userProfileJson);
        return buildJson(
          route,
          wantsObject ? (data[0] ?? null) : data,
          wantsObject && !data[0] ? 404 : 200,
        );
      }
      if (method === 'PATCH') {
        const target = users.find((u) => u.id === idFilter);
        if (!target) return buildJson(route, { message: 'Not found' }, 404);
        if (typeof body['first_name'] === 'string') target.first_name = body['first_name'];
        if (typeof body['last_name'] === 'string') target.last_name = body['last_name'];
        target.updated_at = new Date().toISOString();
        const data = userProfileJson(target);
        return buildJson(route, wantsObject ? data : [data]);
      }
    }

    if (pathname === '/rest/v1/role_permissions' && method === 'GET') {
      const roleFilter = parseEqFilter(url.searchParams.get('role'));
      const rows = roleFilter
        ? ROLE_PERMISSIONS.filter((r) => r.role === roleFilter)
        : ROLE_PERMISSIONS;
      return buildJson(route, rows);
    }

    if (pathname === '/rest/v1/user_permissions' && method === 'GET') {
      const userIdFilter = parseEqFilter(url.searchParams.get('user_id'));
      const rows = userIdFilter ? overrides.filter((o) => o.user_id === userIdFilter) : overrides;
      return buildJson(route, rows);
    }

    if (pathname === '/rest/v1/products') {
      const idFilter = parseEqFilter(url.searchParams.get('id'));
      if (method === 'GET') {
        const rows = idFilter ? products.filter((p) => p.id === idFilter) : products;
        return buildJson(route, wantsObject ? (rows[0] ?? null) : rows);
      }
      if (method === 'POST') {
        const sku = String(body['sku'] ?? '').trim();
        if (sku && products.some((p) => p.sku.trim().toLowerCase() === sku.toLowerCase())) {
          return buildJson(route, { code: '23505', message: 'Duplicate SKU' }, 409);
        }
        const inserted: MockProduct = {
          id: `p-${++seq}`,
          sku,
          name: String(body['name'] ?? ''),
          category: String(body['category'] ?? ''),
          cost_price: Number(body['cost_price']) || 0,
          price: Number(body['price']) || 0,
          stock: Number(body['stock']) || 0,
          warranty_months: Number(body['warranty_months']) || 0,
          description: String(body['description'] ?? ''),
          created_at: new Date().toISOString(),
        };
        products.unshift(inserted);
        return buildJson(route, wantsObject ? inserted : [inserted], 201);
      }
      if (method === 'PATCH') {
        const target = products.find((p) => p.id === idFilter);
        if (!target) return buildJson(route, { message: 'Not found' }, 404);
        Object.assign(target, body);
        return buildJson(route, wantsObject ? target : [target]);
      }
      if (method === 'DELETE') {
        const idx = products.findIndex((p) => p.id === idFilter);
        if (idx >= 0) products.splice(idx, 1);
        return buildJson(route, []);
      }
    }

    if (pathname === '/rest/v1/sales') {
      const idFilter = parseEqFilter(url.searchParams.get('id'));
      if (method === 'GET') {
        const rows = idFilter ? sales.filter((s) => s.id === idFilter) : sales;
        return buildJson(route, wantsObject ? (rows[0] ?? null) : rows);
      }
      if (method === 'PATCH') {
        const target = sales.find((s) => s.id === idFilter);
        if (!target) return buildJson(route, { message: 'Not found' }, 404);
        Object.assign(target, body);
        return buildJson(route, wantsObject ? target : [target]);
      }
      if (method === 'DELETE') {
        const idx = sales.findIndex((s) => s.id === idFilter);
        if (idx >= 0) sales.splice(idx, 1);
        return buildJson(route, []);
      }
    }

    if (pathname === '/rest/v1/services') {
      const idFilter = parseEqFilter(url.searchParams.get('id'));
      if (method === 'GET') {
        const rows = idFilter ? services.filter((s) => s.id === idFilter) : services;
        return buildJson(route, wantsObject ? (rows[0] ?? null) : rows);
      }
      if (method === 'PATCH') {
        const target = services.find((s) => s.id === idFilter);
        if (!target) return buildJson(route, { message: 'Not found' }, 404);
        Object.assign(target, body);
        return buildJson(route, wantsObject ? target : [target]);
      }
      if (method === 'DELETE') {
        const idx = services.findIndex((s) => s.id === idFilter);
        if (idx >= 0) services.splice(idx, 1);
        return buildJson(route, []);
      }
    }

    return buildJson(route, { message: `Unmocked Supabase route: ${method} ${pathname}` }, 404);
  });

  return {
    users,
    products,
    sales,
    services,
    overrides,
    resetData(state: SeedCrmState) {
      if (state.products) {
        products.splice(
          0,
          products.length,
          ...state.products.map((p, idx) => ({
            id: p.id ?? `p-seed-${idx}`,
            sku: p.sku ?? '',
            name: p.name ?? '',
            category: p.category ?? '',
            cost_price: p.cost_price ?? 0,
            price: p.price ?? 0,
            stock: p.stock ?? 0,
            warranty_months: p.warranty_months ?? 0,
            description: p.description ?? '',
            created_at: p.created_at ?? new Date().toISOString(),
          })),
        );
      }
      if (state.sales) {
        sales.splice(0, sales.length, ...state.sales.map(normalizeSeedSale));
      }
      if (state.services) {
        services.splice(0, services.length, ...state.services.map(normalizeSeedService));
      }
      if (state.users) {
        for (const u of state.users) {
          const email = u.email ?? `user${++seq}@evrocomp.ua`;
          const existingIdx = users.findIndex((existing) => existing.email === email);
          const nextUser: MockUser = {
            id: u.id ?? `u-${++seq}`,
            email,
            password: u.password ?? '111111',
            first_name: u.first_name ?? '',
            last_name: u.last_name ?? '',
            role: u.role ?? 'staff',
            is_active: u.is_active ?? true,
            created_at: u.created_at ?? new Date().toISOString(),
            updated_at: u.updated_at ?? new Date().toISOString(),
          };
          if (existingIdx >= 0) {
            users[existingIdx] = nextUser;
          } else {
            users.push(nextUser);
          }
        }
      }
      if (state.overrides) {
        overrides.splice(0, overrides.length, ...state.overrides);
      }
    },
  };
}
