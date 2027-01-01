-- Supabase SQL Editor-এ পুরো SQL একবারে রান করুন।
create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text default '',
  brand text default '',
  material text default '',
  price numeric(12,2) not null default 0,
  sale_price numeric(12,2) not null default 0,
  stock integer not null default 0,
  sku text default '',
  image_url text,
  attributes jsonb not null default '[]'::jsonb,
  description text default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  customer_name text not null,
  phone text not null,
  address text not null,
  quantity integer not null check(quantity > 0),
  unit_price numeric(12,2) not null,
  selected_options jsonb not null default '[]'::jsonb,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Public customer storefront: active products can be read.
create policy "public read active products" on public.products
for select to anon, authenticated using (is_active = true);

-- Admin users: authenticated accounts can manage product records.
create policy "authenticated manage products" on public.products
for all to authenticated using (true) with check (true);

-- Customers can submit orders. Admin can read/update/delete orders.
create policy "public submit orders" on public.orders
for insert to anon, authenticated with check (true);
create policy "authenticated manage orders" on public.orders
for all to authenticated using (true) with check (true);

-- Public image bucket. Upload/update/delete is restricted to logged-in users.
insert into storage.buckets (id, name, public)
values ('product-images','product-images',true)
on conflict (id) do nothing;
create policy "public view product images" on storage.objects
for select to anon, authenticated using (bucket_id = 'product-images');
create policy "authenticated upload product images" on storage.objects
for insert to authenticated with check (bucket_id = 'product-images');
create policy "authenticated update product images" on storage.objects
for update to authenticated using (bucket_id = 'product-images') with check (bucket_id = 'product-images');
create policy "authenticated delete product images" on storage.objects
for delete to authenticated using (bucket_id = 'product-images');
