-- Add covering indexes for created_by foreign keys
create index if not exists sales_created_by_idx on public.sales (created_by);
create index if not exists services_created_by_idx on public.services (created_by);
