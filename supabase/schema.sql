-- =====================================================================
-- KaisseBeauté SN – Schéma Supabase
-- À coller UNE FOIS dans : Supabase > SQL Editor > New query > Run
-- =====================================================================

-- Catalogue produits (propre à chaque utilisateur)
create table if not exists public.products (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null,
  category   text not null,
  price      integer not null check (price >= 0),
  cost       integer check (cost >= 0),
  created_at timestamptz not null default now()
);

-- Ventes (une ligne = un produit vendu, comme dans l'ancien fichier HTML)
create table if not exists public.sales (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  sold_at      timestamptz not null default now(),
  product_name text not null,
  category     text not null,
  qty          integer not null check (qty > 0),
  unit_price   integer not null check (unit_price >= 0),
  unit_cost    integer check (unit_cost >= 0),
  payment      text not null check (payment in ('Wave','Orange Money','Espèces','Carte / Virement')),
  note         text,
  created_at   timestamptz not null default now()
);

create index if not exists sales_user_sold_at_idx on public.sales (user_id, sold_at desc);
create index if not exists products_user_idx on public.products (user_id);

-- Sécurité : chaque utilisateur ne voit et ne modifie QUE ses propres données
alter table public.products enable row level security;
alter table public.sales    enable row level security;

drop policy if exists "products_own" on public.products;
create policy "products_own" on public.products
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "sales_own" on public.sales;
create policy "sales_own" on public.sales
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ---------------------------------------------------------------------
-- Fonctions ajoutées en v2 (identique à migrations/002_features.sql)
-- ---------------------------------------------------------------------

alter table public.sales
  add column if not exists customer     text,
  add column if not exists channel      text check (channel in ('Instagram','WhatsApp','TikTok','Facebook','En personne','Autre')),
  add column if not exists discount     integer not null default 0 check (discount >= 0),
  add column if not exists delivery_fee integer not null default 0 check (delivery_fee >= 0),
  add column if not exists amount_paid  integer check (amount_paid >= 0),   -- NULL = payé en totalité
  add column if not exists deleted_at   timestamptz;                         -- NULL = vente active

create index if not exists sales_user_active_idx
  on public.sales (user_id, sold_at desc) where deleted_at is null;

create table if not exists public.expenses (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  spent_on   date not null default current_date,
  category   text not null check (category in ('Livraison','Publicité','Emballage','Transport','Autre')),
  label      text not null,
  amount     integer not null check (amount > 0),
  created_at timestamptz not null default now()
);

create index if not exists expenses_user_date_idx on public.expenses (user_id, spent_on desc);

alter table public.expenses enable row level security;

drop policy if exists "expenses_own" on public.expenses;
create policy "expenses_own" on public.expenses
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
