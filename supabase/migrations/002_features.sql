-- =====================================================================
-- Migration 002 — à exécuter UNE FOIS dans Supabase > SQL Editor,
-- AVANT de déployer la nouvelle version de l'application.
-- (Sans danger si exécutée deux fois. Les ventes existantes sont conservées.)
-- Ajoute : cliente, canal de vente, remise, frais de livraison, paiement
-- partiel (reste à payer), suppression avec annulation, et les dépenses.
-- =====================================================================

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
