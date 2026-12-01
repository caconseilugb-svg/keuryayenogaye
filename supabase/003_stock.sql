-- =====================================================================
-- Migration 003 — Suivi du stock des produits du catalogue.
-- À exécuter UNE FOIS dans Supabase > SQL Editor > Run
-- (sans danger si exécutée deux fois ; les ventes existantes ne sont pas modifiées).
--
-- • products.stock = quantité actuellement en stock (vide = produit non suivi).
-- • Un déclencheur ajuste le stock tout seul : vente enregistrée (-), vente modifiée,
--   supprimée (+, stock rendu) ou récupérée (-). Il fonctionne aussi pour les ventes
--   envoyées après une coupure réseau.
-- • Le lien entre une vente et un produit se fait par le NOM du produit.
-- =====================================================================

alter table public.products add column if not exists stock integer;

create or replace function public.sync_stock() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  old_q integer := 0;
  new_q integer := 0;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    if old.deleted_at is null then old_q := old.qty; end if;
    if old_q <> 0 then
      update public.products set stock = stock + old_q
       where user_id = old.user_id and stock is not null
         and lower(trim(name)) = lower(trim(old.product_name));
    end if;
  end if;

  if tg_op in ('INSERT', 'UPDATE') then
    if new.deleted_at is null then new_q := new.qty; end if;
    if new_q <> 0 then
      update public.products set stock = stock - new_q
       where user_id = new.user_id and stock is not null
         and lower(trim(name)) = lower(trim(new.product_name));
    end if;
    return new;
  end if;
  return old;
end $$;

drop trigger if exists sales_stock_sync on public.sales;
create trigger sales_stock_sync
  after insert or delete or update of qty, product_name, deleted_at on public.sales
  for each row execute function public.sync_stock();