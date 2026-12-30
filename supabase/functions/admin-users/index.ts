import 'jsr:@supabase/functions-js/edge-runtime.d.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const VALID_ROLES = new Set(['admin', 'manager', 'technician', 'staff']);

interface PermissionOverrideInput {
  permission: string;
  granted: boolean;
}

interface CreatePayload {
  action: 'create';
  email: string;
  password: string;
  firstName?: string;
  lastName?: string;
  role: string;
  isActive?: boolean;
  overrides?: PermissionOverrideInput[];
}

interface UpdatePayload {
  action: 'update';
  userId: string;
  firstName?: string;
  lastName?: string;
  role: string;
  isActive: boolean;
  password?: string;
  overrides?: PermissionOverrideInput[];
}

interface DeletePayload {
  action: 'delete';
  userId: string;
}

type AdminActionPayload = CreatePayload | UpdatePayload | DeletePayload;

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      'Content-Type': 'application/json',
    },
  });
}

function resolveEnvKey(
  directNames: readonly string[],
  jsonMapName: string,
): string | undefined {
  for (const name of directNames) {
    const val = Deno.env.get(name);
    if (val) return val;
  }
  const mapRaw = Deno.env.get(jsonMapName);
  if (mapRaw) {
    try {
      const parsed = JSON.parse(mapRaw) as Record<string, unknown>;
      const defaultKey = parsed['default'];
      if (typeof defaultKey === 'string' && defaultKey) {
        return defaultKey;
      }
      const firstKey = Object.values(parsed).find(
        (v): v is string => typeof v === 'string' && v.length > 0,
      );
      if (firstKey) return firstKey;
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

  let payload: AdminActionPayload;
  try {
    payload = (await req.json()) as AdminActionPayload;
  } catch {
    return jsonResponse({ error: 'Некоректний JSON у запиті' }, 400);
  }

  if (payload.action === 'create') {
    const email = (payload.email ?? '').trim().toLowerCase();
    const password = payload.password ?? '';
    const firstName = (payload.firstName ?? '').trim();
    const lastName = (payload.lastName ?? '').trim();
    const role = payload.role;
    const isActive = payload.isActive !== false;

    if (!email || !email.includes('@')) {
      return jsonResponse({ error: 'Вкажіть коректний email' }, 400);
    }
    if (password.length < 6) {
      return jsonResponse({ error: 'Пароль має містити щонайменше 6 символів' }, 400);
    }
    if (!VALID_ROLES.has(role)) {
      return jsonResponse({ error: 'Некоректна роль користувача' }, 400);
    }

    const { data: created, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { first_name: firstName, last_name: lastName },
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
        email,
        first_name: firstName,
        last_name: lastName,
        role,
        is_active: isActive,
      },
      { onConflict: 'id' },
    );

    if (profileError) {
      await adminClient.auth.admin.deleteUser(newUserId);
      return jsonResponse({ error: profileError.message }, 500);
    }

    if (!isActive) {
      await adminClient.auth.admin.updateUserById(newUserId, { ban_duration: '876000h' });
    }

    if (Array.isArray(payload.overrides) && payload.overrides.length > 0) {
      const rows = payload.overrides.map((o) => ({
        user_id: newUserId,
        permission: o.permission,
        granted: Boolean(o.granted),
      }));
      const { error: permError } = await adminClient.from('user_permissions').insert(rows);
      if (permError) {
        return jsonResponse({ error: permError.message }, 500);
      }
    }

    return jsonResponse({ userId: newUserId }, 201);
  }

  if (payload.action === 'update') {
    const userId = payload.userId;
    if (!userId) {
      return jsonResponse({ error: 'Не вказано ID користувача' }, 400);
    }
    if (!VALID_ROLES.has(payload.role)) {
      return jsonResponse({ error: 'Некоректна роль користувача' }, 400);
    }
    if (userId === callerId && !payload.isActive) {
      return jsonResponse({ error: 'Ви не можете заблокувати власний обліковий запис' }, 400);
    }
    if (userId === callerId && payload.role !== 'admin') {
      return jsonResponse({ error: 'Ви не можете зняти роль адміністратора з себе' }, 400);
    }

    const { error: profileError } = await adminClient
      .from('profiles')
      .update({
        first_name: (payload.firstName ?? '').trim(),
        last_name: (payload.lastName ?? '').trim(),
        role: payload.role,
        is_active: Boolean(payload.isActive),
      })
      .eq('id', userId);

    if (profileError) {
      return jsonResponse({ error: profileError.message }, 500);
    }

    if (payload.password !== undefined && payload.password !== '') {
      if (payload.password.length < 6) {
        return jsonResponse({ error: 'Пароль має містити щонайменше 6 символів' }, 400);
      }
    }

    const authUpdate: { ban_duration: string; password?: string } = {
      ban_duration: payload.isActive ? 'none' : '876000h',
      ...(payload.password ? { password: payload.password } : {}),
    };
    const { error: authUpdateError } = await adminClient.auth.admin.updateUserById(
      userId,
      authUpdate,
    );
    if (authUpdateError) {
      return jsonResponse({ error: authUpdateError.message }, 400);
    }

    if (Array.isArray(payload.overrides)) {
      const { error: deletePermError } = await adminClient
        .from('user_permissions')
        .delete()
        .eq('user_id', userId);
      if (deletePermError) {
        return jsonResponse({ error: deletePermError.message }, 500);
      }

      if (payload.overrides.length > 0) {
        const rows = payload.overrides.map((o) => ({
          user_id: userId,
          permission: o.permission,
          granted: Boolean(o.granted),
        }));
        const { error: insertPermError } = await adminClient
          .from('user_permissions')
          .insert(rows);
        if (insertPermError) {
          return jsonResponse({ error: insertPermError.message }, 500);
        }
      }
    }

    return jsonResponse({ userId });
  }

  if (payload.action === 'delete') {
    const userId = payload.userId;
    if (!userId) {
      return jsonResponse({ error: 'Не вказано ID користувача' }, 400);
    }
    if (userId === callerId) {
      return jsonResponse({ error: 'Ви не можете видалити власний обліковий запис' }, 400);
    }

    const { error: deleteError } = await adminClient.auth.admin.deleteUser(userId);
    if (deleteError) {
      return jsonResponse({ error: deleteError.message }, 400);
    }

    return jsonResponse({ deleted: true });
  }

  return jsonResponse({ error: 'Невідома дія' }, 400);
});
