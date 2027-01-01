import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_ROLES = new Set<string>(['admin', 'manager', 'technician', 'staff']);

const VALID_PERMISSIONS = new Set<string>([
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
]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface PermissionOverrideInput {
  readonly permission: string;
  readonly granted: boolean;
}

interface CreatePayload {
  readonly action: 'create';
  readonly email: string;
  readonly password: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: string;
  readonly isActive: boolean;
  readonly overrides: readonly PermissionOverrideInput[];
}

interface UpdatePayload {
  readonly action: 'update';
  readonly userId: string;
  readonly firstName: string;
  readonly lastName: string;
  readonly role: string;
  readonly isActive: boolean;
  readonly password?: string;
  readonly overrides?: readonly PermissionOverrideInput[];
}

interface DeletePayload {
  readonly action: 'delete';
  readonly userId: string;
}

type AdminActionPayload = CreatePayload | UpdatePayload | DeletePayload;

type ParseResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

function readOptionalString(record: Record<string, unknown>, key: string): string {
  const val = record[key];
  return typeof val === 'string' ? val.trim() : '';
}

function parseOverrides(raw: unknown): ParseResult<readonly PermissionOverrideInput[]> {
  if (raw === undefined) {
    return { ok: true, value: [] };
  }
  if (!Array.isArray(raw)) {
    return { ok: false, error: 'Некоректний формат індивідуальних дозволів' };
  }
  const overrides: PermissionOverrideInput[] = [];
  for (const item of raw) {
    if (!isRecord(item)) {
      return { ok: false, error: 'Некоректний елемент у списку дозволів' };
    }
    const permission = item['permission'];
    if (typeof permission !== 'string' || !VALID_PERMISSIONS.has(permission)) {
      return { ok: false, error: 'Передано невідомий ключ дозволу' };
    }
    if (typeof item['granted'] !== 'boolean') {
      return { ok: false, error: 'Поле granted має бути булевим значенням' };
    }
    overrides.push({ permission, granted: item['granted'] });
  }
  return { ok: true, value: overrides };
}

function parseAdminActionPayload(raw: unknown): ParseResult<AdminActionPayload> {
  if (!isRecord(raw)) {
    return { ok: false, error: 'Тіло запиту має бути JSON-обʼєктом' };
  }

  const action = raw['action'];

  if (action === 'create') {
    const email = readOptionalString(raw, 'email').toLowerCase();
    const password = typeof raw['password'] === 'string' ? raw['password'] : '';
    const role = typeof raw['role'] === 'string' ? raw['role'] : '';
    const isActive = raw['isActive'] === undefined ? true : Boolean(raw['isActive']);

    if (!email || !email.includes('@')) {
      return { ok: false, error: 'Вкажіть коректний email' };
    }
    if (password.length < 6) {
      return { ok: false, error: 'Пароль має містити щонайменше 6 символів' };
    }
    if (!VALID_ROLES.has(role)) {
      return { ok: false, error: 'Некоректна роль користувача' };
    }

    const overridesResult = parseOverrides(raw['overrides']);
    if (!overridesResult.ok) {
      return overridesResult;
    }

    return {
      ok: true,
      value: {
        action: 'create',
        email,
        password,
        firstName: readOptionalString(raw, 'firstName'),
        lastName: readOptionalString(raw, 'lastName'),
        role,
        isActive,
        overrides: overridesResult.value,
      },
    };
  }

  if (action === 'update') {
    const userId = raw['userId'];
    if (!isUuid(userId)) {
      return { ok: false, error: 'Некоректний ID користувача' };
    }
    const role = typeof raw['role'] === 'string' ? raw['role'] : '';
    if (!VALID_ROLES.has(role)) {
      return { ok: false, error: 'Некоректна роль користувача' };
    }
    if (typeof raw['isActive'] !== 'boolean') {
      return { ok: false, error: 'Не вказано статус активності користувача' };
    }

    let password: string | undefined;
    if (raw['password'] !== undefined && raw['password'] !== '') {
      if (typeof raw['password'] !== 'string' || raw['password'].length < 6) {
        return { ok: false, error: 'Пароль має містити щонайменше 6 символів' };
      }
      password = raw['password'];
    }

    let overrides: readonly PermissionOverrideInput[] | undefined;
    if (raw['overrides'] !== undefined) {
      const overridesResult = parseOverrides(raw['overrides']);
      if (!overridesResult.ok) {
        return overridesResult;
      }
      overrides = overridesResult.value;
    }

    return {
      ok: true,
      value: {
        action: 'update',
        userId,
        firstName: readOptionalString(raw, 'firstName'),
        lastName: readOptionalString(raw, 'lastName'),
        role,
        isActive: raw['isActive'],
        ...(password !== undefined ? { password } : {}),
        ...(overrides !== undefined ? { overrides } : {}),
      },
    };
  }

  if (action === 'delete') {
    const userId = raw['userId'];
    if (!isUuid(userId)) {
      return { ok: false, error: 'Некоректний ID користувача' };
    }
    return {
      ok: true,
      value: {
        action: 'delete',
        userId,
      },
    };
  }

  return { ok: false, error: 'Невідома дія' };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function resolveEnvKey(directNames: readonly string[], jsonMapName: string): string | undefined {
  for (const name of directNames) {
    const val = Deno.env.get(name);
    if (val) return val;
  }
  const mapRaw = Deno.env.get(jsonMapName);
  if (mapRaw) {
    try {
      const parsed: unknown = JSON.parse(mapRaw);
      if (isRecord(parsed)) {
        const defaultKey = parsed['default'];
        if (typeof defaultKey === 'string' && defaultKey) {
          return defaultKey;
        }
        const firstKey = Object.values(parsed).find(
          (v): v is string => typeof v === 'string' && v.length > 0,
        );
        if (firstKey) return firstKey;
      }
    } catch {
      // Ignore invalid JSON map
    }
  }
  return undefined;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Метод не підтримується' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = resolveEnvKey(
    ['SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'],
    'SUPABASE_PUBLISHABLE_KEYS',
  );
  const serviceRoleKey = resolveEnvKey(
    ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY'],
    'SUPABASE_SECRET_KEYS',
  );

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Сервер не налаштований для керування користувачами' }, 500);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) {
    return jsonResponse({ error: 'Потрібна авторизація' }, 401);
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Недійсний або прострочений токен доступу' }, 401);
  }

  const callerId = userData.user.id;
  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: callerProfile, error: callerProfileError } = await adminClient
    .from('profiles')
    .select('id, role, is_active')
    .eq('id', callerId)
    .single();

  if (callerProfileError || !callerProfile || !callerProfile.is_active) {
    return jsonResponse({ error: 'Обліковий запис неактивний або не знайдений' }, 403);
  }

  let canManage = callerProfile.role === 'admin';
  if (!canManage) {
    const [{ data: overrideRow }, { data: rolePermRow }] = await Promise.all([
      adminClient
        .from('user_permissions')
        .select('granted')
        .eq('user_id', callerId)
        .eq('permission', 'admin.manage')
        .maybeSingle(),
      adminClient
        .from('role_permissions')
        .select('permission')
        .eq('role', callerProfile.role)
        .eq('permission', 'admin.manage')
        .maybeSingle(),
    ]);
    canManage = overrideRow ? overrideRow.granted === true : rolePermRow !== null;
  }

  if (!canManage) {
    return jsonResponse({ error: 'Недостатньо прав для керування персоналом' }, 403);
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return jsonResponse({ error: 'Некоректний JSON у запиті' }, 400);
  }

  const parsed = parseAdminActionPayload(rawBody);
  if (!parsed.ok) {
    return jsonResponse({ error: parsed.error }, 400);
  }

  const payload = parsed.value;

  if (payload.action === 'create') {
    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email: payload.email,
      password: payload.password,
      email_confirm: true,
      user_metadata: { first_name: payload.firstName, last_name: payload.lastName },
    });

    if (createError || !created.user) {
      return jsonResponse(
        { error: createError?.message ?? 'Не вдалося створити користувача' },
        400,
      );
    }

    const newUserId = created.user.id;
    const { error: profileError } = await adminClient.from('profiles').upsert(
      {
        id: newUserId,
        email: payload.email,
        first_name: payload.firstName,
        last_name: payload.lastName,
        role: payload.role,
        is_active: payload.isActive,
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      console.error('Failed to upsert profile for created user', profileError);
      await adminClient.auth.admin.deleteUser(newUserId);
      return jsonResponse({ error: 'Не вдалося зберегти профіль користувача' }, 500);
    }

    if (!payload.isActive) {
      await adminClient.auth.admin.updateUserById(newUserId, { ban_duration: '876000h' });
    }

    if (payload.overrides.length > 0) {
      const rows = payload.overrides.map((o) => ({
        user_id: newUserId,
        permission: o.permission,
        granted: o.granted,
      }));
      const { error: permError } = await adminClient.from('user_permissions').insert(rows);
      if (permError) {
        console.error('Failed to insert user_permissions for created user', permError);
        return jsonResponse({ error: 'Не вдалося зберегти права доступу користувача' }, 500);
      }
    }

    return jsonResponse({ userId: newUserId }, 201);
  }

  if (payload.action === 'update') {
    if (payload.userId === callerId && !payload.isActive) {
      return jsonResponse({ error: 'Ви не можете заблокувати власний обліковий запис' }, 400);
    }
    if (payload.userId === callerId && payload.role !== 'admin') {
      return jsonResponse({ error: 'Ви не можете зняти роль адміністратора з себе' }, 400);
    }

    const { error: profileError } = await adminClient
      .from('profiles')
      .update({
        first_name: payload.firstName,
        last_name: payload.lastName,
        role: payload.role,
        is_active: payload.isActive,
      })
      .eq('id', payload.userId);

    if (profileError) {
      console.error('Failed to update profile', profileError);
      return jsonResponse({ error: 'Не вдалося оновити профіль користувача' }, 500);
    }

    const authUpdate: { ban_duration: string; password?: string } = {
      ban_duration: payload.isActive ? 'none' : '876000h',
      ...(payload.password !== undefined ? { password: payload.password } : {}),
    };
    const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
      payload.userId,
      authUpdate,
    );
    if (authUpdateError) {
      return jsonResponse({ error: authUpdateError.message }, 400);
    }

    if (payload.overrides !== undefined) {
      const { error: deletePermError } = await adminClient
        .from('user_permissions')
        .delete()
        .eq('user_id', payload.userId);
      if (deletePermError) {
        console.error('Failed to clear user_permissions', deletePermError);
        return jsonResponse({ error: 'Не вдалося оновити права доступу користувача' }, 500);
      }

      if (payload.overrides.length > 0) {
        const rows = payload.overrides.map((o) => ({
          user_id: payload.userId,
          permission: o.permission,
          granted: o.granted,
        }));
        const { error: insertPermError } = await adminClient.from('user_permissions').insert(rows);
        if (insertPermError) {
          console.error('Failed to insert updated user_permissions', insertPermError);
          return jsonResponse({ error: 'Не вдалося зберегти права доступу користувача' }, 500);
        }
      }
    }

    return jsonResponse({ userId: payload.userId });
  }

  if (payload.userId === callerId) {
    return jsonResponse({ error: 'Ви не можете видалити власний обліковий запис' }, 400);
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(payload.userId);
  if (deleteError) {
    return jsonResponse({ error: deleteError.message }, 400);
  }

  return jsonResponse({ deleted: true });
});
