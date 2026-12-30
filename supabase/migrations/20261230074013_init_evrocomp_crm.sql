-- Єврокомп CRM: Initial schema, RBAC permissions, RLS policies, and RPC functions

-- =============================================================================
-- 1. Private schema for internal helpers and triggers
-- =============================================================================
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- =============================================================================
-- 2. Tables in public schema
-- =============================================================================

-- Staff profiles linked to auth.users
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  first_name text not null default '',
  last_name text not null default '',
  role text not null default 'staff' check (role in ('admin', 'manager', 'technician', 'staff')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Role-based default permission matrix
create table public.role_permissions (
  role text not null check (role in ('admin', 'manager', 'technician', 'staff')),
  permission text not null,
  primary key (role, permission)
);

-- Per-user permission overrides (granted = true grants, false revokes)
create table public.user_permissions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  permission text not null,
  granted boolean not null,
  primary key (user_id, permission)
);

create index user_permissions_user_id_idx on public.user_permissions (user_id);

-- Product catalog
create table public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null default '',
  name text not null default '',
  category text not null default '' check (
    category in (
      '',
      'Ноутбуки',
      'Комплектуючі',
      'Монітори',
      'Периферія',
      'Мережеве обладнання',
      'Кабелі та адаптери',
      'Інше'
    )
  ),
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  price numeric(12, 2) not null default 0 check (price >= 0),
  stock integer not null default 0 check (stock >= 0),
  warranty_months integer not null default 0 check (warranty_months >= 0),
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Guarantee case-insensitive SKU uniqueness for non-empty SKUs
create unique index products_sku_unique_idx
  on public.products (lower(btrim(sku)))
  where btrim(sku) <> '';

create trigger products_set_updated_at
  before update on public.products
  for each row execute function private.set_updated_at();

-- Sales orders
create table public.sales (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  created_at timestamptz not null default now(),
  customer_name text not null default '',
  customer_phone text not null default '',
  payment_method text not null check (payment_method in ('Готівка', 'Картка', 'Безготівковий')),
  status text not null default 'Нове' check (status in ('Нове', 'Оплачено', 'Виконано', 'Архів')),
  previous_status text check (
    previous_status is null or previous_status in ('Нове', 'Оплачено', 'Виконано')
  ),
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  total numeric(12, 2) not null default 0 check (total >= 0),
  notes text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index sales_status_created_at_idx on public.sales (status, created_at desc);

create trigger sales_set_updated_at
  before update on public.sales
  for each row execute function private.set_updated_at();

-- Sale line items
create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null default '',
  sku text not null default '',
  qty integer not null check (qty > 0),
  price numeric(12, 2) not null check (price >= 0),
  warranty_months integer not null default 0 check (warranty_months >= 0)
);

create index sale_items_sale_id_idx on public.sale_items (sale_id);
create index sale_items_product_id_idx on public.sale_items (product_id);
create index sale_items_sku_lower_idx
  on public.sale_items (lower(btrim(sku)))
  where btrim(sku) <> '';

-- Service orders
create table public.services (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  created_at timestamptz not null default now(),
  customer_name text not null,
  customer_phone text not null,
  device_type text not null check (
    device_type in (
      'Ноутбук',
      'Стаціонарний ПК',
      'Монітор',
      'Принтер / БФП',
      'Смартфон / Планшет',
      'Мережеве обладнання',
      'Інше'
    )
  ),
  device_model text not null,
  serial_number text not null default '',
  issue_description text not null,
  diagnostics text not null default '',
  work_done text not null default '',
  estimated_cost numeric(12, 2) not null default 0 check (estimated_cost >= 0),
  status text not null default 'Прийнято' check (
    status in ('Прийнято', 'Діагностика', 'В роботі', 'Готово', 'Видано', 'Архів')
  ),
  previous_status text check (
    previous_status is null
    or previous_status in ('Прийнято', 'Діагностика', 'В роботі', 'Готово', 'Видано')
  ),
  technician text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index services_status_created_at_idx on public.services (status, created_at desc);

create trigger services_set_updated_at
  before update on public.services
  for each row execute function private.set_updated_at();

-- =============================================================================
-- 3. Seed role_permissions matrix (20 permissions across 5 modules)
-- =============================================================================
insert into public.role_permissions (role, permission) values
  -- admin: all 20 permissions
  ('admin', 'catalog.view'),
  ('admin', 'catalog.create'),
  ('admin', 'catalog.edit'),
  ('admin', 'catalog.delete'),
  ('admin', 'catalog.view_cost'),
  ('admin', 'sales.view'),
  ('admin', 'sales.create'),
  ('admin', 'sales.edit_status'),
  ('admin', 'sales.archive'),
  ('admin', 'sales.print'),
  ('admin', 'service.view'),
  ('admin', 'service.create'),
  ('admin', 'service.edit'),
  ('admin', 'service.archive'),
  ('admin', 'service.print'),
  ('admin', 'archive.view'),
  ('admin', 'archive.restore'),
  ('admin', 'archive.delete'),
  ('admin', 'archive.print'),
  ('admin', 'admin.manage'),
  -- manager: full catalog, sales, service + archive without permanent delete
  ('manager', 'catalog.view'),
  ('manager', 'catalog.create'),
  ('manager', 'catalog.edit'),
  ('manager', 'catalog.delete'),
  ('manager', 'catalog.view_cost'),
  ('manager', 'sales.view'),
  ('manager', 'sales.create'),
  ('manager', 'sales.edit_status'),
  ('manager', 'sales.archive'),
  ('manager', 'sales.print'),
  ('manager', 'service.view'),
  ('manager', 'service.create'),
  ('manager', 'service.edit'),
  ('manager', 'service.archive'),
  ('manager', 'service.print'),
  ('manager', 'archive.view'),
  ('manager', 'archive.restore'),
  ('manager', 'archive.print'),
  -- technician: view catalog, full service, view/print archive
  ('technician', 'catalog.view'),
  ('technician', 'service.view'),
  ('technician', 'service.create'),
  ('technician', 'service.edit'),
  ('technician', 'service.archive'),
  ('technician', 'service.print'),
  ('technician', 'archive.view'),
  ('technician', 'archive.print'),
  -- staff: view catalog, basic sales & service creation/printing
  ('staff', 'catalog.view'),
  ('staff', 'sales.view'),
  ('staff', 'sales.create'),
  ('staff', 'sales.print'),
  ('staff', 'service.view'),
  ('staff', 'service.create'),
  ('staff', 'service.print')
on conflict (role, permission) do nothing;

-- =============================================================================
-- 4. Private authorization helper & profile triggers
-- =============================================================================
create or replace function private.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.user_permissions up
      on up.user_id = p.id and up.permission = p_permission
    left join public.role_permissions rp
      on rp.role = p.role and rp.permission = p_permission
    where p.id = (select auth.uid())
      and p.is_active = true
      and (
        p.role = 'admin'
        or coalesce(up.granted, rp.permission is not null)
      )
  );
$$;

revoke all on function private.has_permission(text) from public;
grant execute on function private.has_permission(text) to authenticated;

-- Automatically create profile row on new auth.users signup (default: staff)
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, first_name, last_name, role, is_active)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'first_name', ''),
    coalesce(new.raw_user_meta_data ->> 'last_name', ''),
    'staff',
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Prevent non-admin users from altering role, is_active, or email directly
create or replace function private.guard_profile_self_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if current_user not in ('postgres', 'service_role', 'supabase_admin')
     and not private.has_permission('admin.manage') then
    if new.role is distinct from old.role then
      raise exception 'Недостатньо прав для зміни ролі';
    end if;
    if new.is_active is distinct from old.is_active then
      raise exception 'Недостатньо прав для зміни статусу активності';
    end if;
    if new.email is distinct from old.email then
      raise exception 'Недостатньо прав для зміни email';
    end if;
  end if;
  return new;
end;
$$;

create trigger profiles_guard_self_update
  before update on public.profiles
  for each row execute function private.guard_profile_self_update();

-- =============================================================================
-- 5. Grants & Row Level Security (RLS)
-- =============================================================================
revoke all on table public.profiles from public, anon;
revoke all on table public.role_permissions from public, anon;
revoke all on table public.user_permissions from public, anon;
revoke all on table public.products from public, anon;
revoke all on table public.sales from public, anon;
revoke all on table public.sale_items from public, anon;
revoke all on table public.services from public, anon;

grant select, update on table public.profiles to authenticated;
grant select on table public.role_permissions to authenticated;
grant select, insert, update, delete on table public.user_permissions to authenticated;
grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.sales to authenticated;
grant select, insert, delete on table public.sale_items to authenticated;
grant select, insert, update, delete on table public.services to authenticated;

alter table public.profiles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.user_permissions enable row level security;
alter table public.products enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.services enable row level security;

-- profiles policies
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id or private.has_permission('admin.manage'));

create policy "profiles_update_own_or_admin"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id or private.has_permission('admin.manage'))
  with check ((select auth.uid()) = id or private.has_permission('admin.manage'));

-- role_permissions policies
create policy "role_permissions_select_active_users"
  on public.role_permissions for select
  to authenticated
  using (
    private.has_permission('admin.manage')
    or exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid()) and p.is_active = true
    )
  );

-- user_permissions policies
create policy "user_permissions_select_own_or_admin"
  on public.user_permissions for select
  to authenticated
  using (user_id = (select auth.uid()) or private.has_permission('admin.manage'));

create policy "user_permissions_insert_admin"
  on public.user_permissions for insert
  to authenticated
  with check (private.has_permission('admin.manage'));

create policy "user_permissions_update_admin"
  on public.user_permissions for update
  to authenticated
  using (private.has_permission('admin.manage'))
  with check (private.has_permission('admin.manage'));

create policy "user_permissions_delete_admin"
  on public.user_permissions for delete
  to authenticated
  using (private.has_permission('admin.manage'));

-- products policies
create policy "products_select_permitted"
  on public.products for select
  to authenticated
  using (private.has_permission('catalog.view') or private.has_permission('sales.create'));

create policy "products_insert_permitted"
  on public.products for insert
  to authenticated
  with check (private.has_permission('catalog.create'));

create policy "products_update_permitted"
  on public.products for update
  to authenticated
  using (private.has_permission('catalog.edit'))
  with check (private.has_permission('catalog.edit'));

create policy "products_delete_permitted"
  on public.products for delete
  to authenticated
  using (private.has_permission('catalog.delete'));

-- sales policies
create policy "sales_select_permitted"
  on public.sales for select
  to authenticated
  using (private.has_permission('sales.view') or private.has_permission('archive.view'));

create policy "sales_insert_permitted"
  on public.sales for insert
  to authenticated
  with check (private.has_permission('sales.create'));

create policy "sales_update_permitted"
  on public.sales for update
  to authenticated
  using (
    private.has_permission('sales.edit_status')
    or private.has_permission('sales.archive')
    or private.has_permission('archive.restore')
  )
  with check (
    private.has_permission('sales.edit_status')
    or private.has_permission('sales.archive')
    or private.has_permission('archive.restore')
  );

create policy "sales_delete_permitted"
  on public.sales for delete
  to authenticated
  using (private.has_permission('archive.delete'));

-- sale_items policies
create policy "sale_items_select_permitted"
  on public.sale_items for select
  to authenticated
  using (private.has_permission('sales.view') or private.has_permission('archive.view'));

create policy "sale_items_insert_permitted"
  on public.sale_items for insert
  to authenticated
  with check (private.has_permission('sales.create'));

create policy "sale_items_delete_permitted"
  on public.sale_items for delete
  to authenticated
  using (private.has_permission('archive.delete'));

-- services policies
create policy "services_select_permitted"
  on public.services for select
  to authenticated
  using (private.has_permission('service.view') or private.has_permission('archive.view'));

create policy "services_insert_permitted"
  on public.services for insert
  to authenticated
  with check (private.has_permission('service.create'));

create policy "services_update_permitted"
  on public.services for update
  to authenticated
  using (
    private.has_permission('service.edit')
    or private.has_permission('service.archive')
    or private.has_permission('archive.restore')
  )
  with check (
    private.has_permission('service.edit')
    or private.has_permission('service.archive')
    or private.has_permission('archive.restore')
  );

create policy "services_delete_permitted"
  on public.services for delete
  to authenticated
  using (private.has_permission('archive.delete'));

-- =============================================================================
-- 6. RPC Functions (DB-verified SKU generation, atomic sales/service creation)
-- =============================================================================

-- Generate a unique 6-digit SKU verified against BOTH products and historical sale_items
create or replace function public.generate_unique_sku()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_candidate text;
  v_attempt integer;
  v_exists boolean;
begin
  if not (private.has_permission('catalog.create') or private.has_permission('catalog.edit')) then
    raise exception 'Недостатньо прав для генерації артикула' using errcode = '42501';
  end if;

  for v_attempt in 1..200 loop
    v_candidate := (100000 + floor(random() * 900000))::integer::text;

    select exists (
      select 1 from public.products p where lower(btrim(p.sku)) = v_candidate
      union all
      select 1 from public.sale_items si where lower(btrim(si.sku)) = v_candidate
    ) into v_exists;

    if not v_exists then
      return v_candidate;
    end if;
  end loop;

  -- Deterministic fallback scan if random attempts collide
  for v_attempt in 100000..999999 loop
    v_candidate := v_attempt::text;

    select exists (
      select 1 from public.products p where lower(btrim(p.sku)) = v_candidate
      union all
      select 1 from public.sale_items si where lower(btrim(si.sku)) = v_candidate
    ) into v_exists;

    if not v_exists then
      return v_candidate;
    end if;
  end loop;

  raise exception 'Не вдалося згенерувати унікальний 6-значний артикул';
end;
$$;

revoke all on function public.generate_unique_sku() from public, anon;
grant execute on function public.generate_unique_sku() to authenticated;

-- Check whether an SKU already exists in public.products (case-insensitive)
create or replace function public.check_sku_duplicate(
  p_sku text,
  p_exclude_product_id uuid default null
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_normalized text := lower(btrim(coalesce(p_sku, '')));
begin
  if not (
    private.has_permission('catalog.view')
    or private.has_permission('catalog.create')
    or private.has_permission('catalog.edit')
  ) then
    raise exception 'Недостатньо прав для перевірки артикула' using errcode = '42501';
  end if;

  if v_normalized = '' then
    return false;
  end if;

  return exists (
    select 1
    from public.products p
    where lower(btrim(p.sku)) = v_normalized
      and (p_exclude_product_id is null or p.id <> p_exclude_product_id)
  );
end;
$$;

revoke all on function public.check_sku_duplicate(text, uuid) from public, anon;
grant execute on function public.check_sku_duplicate(text, uuid) to authenticated;

-- Atomically create a sale order, assign П-YYYY-NNN number, and deduct product stock
create or replace function public.create_sale(
  p_customer_name text,
  p_customer_phone text,
  p_payment_method text,
  p_discount numeric,
  p_notes text,
  p_items jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year integer := extract(year from now())::integer;
  v_prefix text := 'П-' || v_year::text || '-';
  v_max_seq integer := 0;
  v_number text;
  v_sale_id uuid;
  v_subtotal numeric(12, 2) := 0;
  v_discount numeric(12, 2) := greatest(0, coalesce(p_discount, 0));
  v_total numeric(12, 2);
  v_item jsonb;
  v_product_id uuid;
  v_qty integer;
  v_product record;
begin
  if not private.has_permission('sales.create') then
    raise exception 'Недостатньо прав для створення продажу' using errcode = '42501';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'Замовлення має містити хоча б один товар';
  end if;

  if p_payment_method not in ('Готівка', 'Картка', 'Безготівковий') then
    raise exception 'Некоректний спосіб оплати';
  end if;

  -- Prevent concurrent collisions when generating order numbers
  perform pg_advisory_xact_lock(hashtext('evrocomp_sale_number_' || v_year::text));

  select coalesce(max(substring(s.number from '(\d+)$')::integer), 0)
  into v_max_seq
  from public.sales s
  where s.number like v_prefix || '%';

  v_number := v_prefix || lpad((v_max_seq + 1)::text, 3, '0');

  -- First pass: lock products, verify stock, calculate authoritative subtotal
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_qty := floor(coalesce((v_item ->> 'qty')::numeric, 0))::integer;

    if v_qty <= 0 then
      raise exception 'Кількість товару має бути більшою за 0';
    end if;

    select id, name, sku, price, stock, warranty_months
    into v_product
    from public.products
    where id = v_product_id
    for update;

    if not found then
      raise exception 'Товар не знайдено в каталозі';
    end if;

    if v_product.stock < v_qty then
      raise exception 'Недостатньо товару «%» на складі (доступно: %)',
        coalesce(nullif(v_product.name, ''), nullif(v_product.sku, ''), 'Без назви'),
        v_product.stock;
    end if;

    v_subtotal := v_subtotal + (v_product.price * v_qty);
  end loop;

  v_discount := least(v_subtotal, v_discount);
  v_total := greatest(0, v_subtotal - v_discount);

  insert into public.sales (
    number,
    customer_name,
    customer_phone,
    payment_method,
    status,
    discount,
    total,
    notes,
    created_by
  )
  values (
    v_number,
    btrim(coalesce(p_customer_name, '')),
    btrim(coalesce(p_customer_phone, '')),
    p_payment_method,
    'Нове',
    v_discount,
    v_total,
    btrim(coalesce(p_notes, '')),
    (select auth.uid())
  )
  returning id into v_sale_id;

  -- Second pass: insert line items and deduct stock
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item ->> 'product_id')::uuid;
    v_qty := floor((v_item ->> 'qty')::numeric)::integer;

    select id, name, sku, price, warranty_months
    into v_product
    from public.products
    where id = v_product_id;

    insert into public.sale_items (
      sale_id,
      product_id,
      product_name,
      sku,
      qty,
      price,
      warranty_months
    )
    values (
      v_sale_id,
      v_product.id,
      coalesce(nullif(v_product.name, ''), nullif(v_product.sku, ''), 'Без назви'),
      v_product.sku,
      v_qty,
      v_product.price,
      v_product.warranty_months
    );

    update public.products
    set stock = stock - v_qty
    where id = v_product.id;
  end loop;

  return v_sale_id;
end;
$$;

revoke all on function public.create_sale(text, text, text, numeric, text, jsonb) from public, anon;
grant execute on function public.create_sale(text, text, text, numeric, text, jsonb) to authenticated;

-- Create a service order with atomic С-YYYY-NNN numbering
create or replace function public.create_service(
  p_customer_name text,
  p_customer_phone text,
  p_device_type text,
  p_device_model text,
  p_serial_number text,
  p_issue_description text,
  p_diagnostics text,
  p_work_done text,
  p_estimated_cost numeric,
  p_status text,
  p_technician text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_year integer := extract(year from now())::integer;
  v_prefix text := 'С-' || v_year::text || '-';
  v_max_seq integer := 0;
  v_number text;
  v_service_id uuid;
begin
  if not private.has_permission('service.create') then
    raise exception 'Недостатньо прав для створення сервісної заявки' using errcode = '42501';
  end if;

  if btrim(coalesce(p_customer_name, '')) = '' then
    raise exception 'Вкажіть ПІБ клієнта';
  end if;

  if btrim(coalesce(p_customer_phone, '')) = '' then
    raise exception 'Вкажіть номер телефону';
  end if;

  if btrim(coalesce(p_device_model, '')) = '' then
    raise exception 'Вкажіть модель пристрою';
  end if;

  if btrim(coalesce(p_issue_description, '')) = '' then
    raise exception 'Опишіть несправність';
  end if;

  perform pg_advisory_xact_lock(hashtext('evrocomp_service_number_' || v_year::text));

  select coalesce(max(substring(s.number from '(\d+)$')::integer), 0)
  into v_max_seq
  from public.services s
  where s.number like v_prefix || '%';

  v_number := v_prefix || lpad((v_max_seq + 1)::text, 3, '0');

  insert into public.services (
    number,
    customer_name,
    customer_phone,
    device_type,
    device_model,
    serial_number,
    issue_description,
    diagnostics,
    work_done,
    estimated_cost,
    status,
    technician,
    created_by
  )
  values (
    v_number,
    btrim(p_customer_name),
    btrim(p_customer_phone),
    p_device_type,
    btrim(p_device_model),
    btrim(coalesce(p_serial_number, '')),
    btrim(p_issue_description),
    btrim(coalesce(p_diagnostics, '')),
    btrim(coalesce(p_work_done, '')),
    greatest(0, coalesce(p_estimated_cost, 0)),
    coalesce(nullif(p_status, ''), 'Прийнято'),
    btrim(coalesce(p_technician, '')),
    (select auth.uid())
  )
  returning id into v_service_id;

  return v_service_id;
end;
$$;

revoke all on function public.create_service(text, text, text, text, text, text, text, text, numeric, text, text) from public, anon;
grant execute on function public.create_service(text, text, text, text, text, text, text, text, numeric, text, text) to authenticated;
