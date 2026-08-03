-- NEFO inventory management. Run after 001 and 002.
-- These functions keep destructive inventory changes transactional.

create or replace function public.remove_stock_purchase(p_purchase_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_purchase public.stock_purchases%rowtype; v_ing public.ingredients%rowtype; v_average numeric;
begin
  if not public.is_manager() then raise exception 'Hanya owner atau manager yang dapat menghapus pembelian'; end if;
  select * into v_purchase from public.stock_purchases where id = p_purchase_id for update;
  if not found then raise exception 'Riwayat pembelian tidak ditemukan'; end if;
  select * into v_ing from public.ingredients where id = v_purchase.ingredient_id for update;
  if v_ing.current_stock < v_purchase.base_quantity then raise exception 'Pembelian tidak dapat dihapus karena stok sudah terpakai'; end if;
  delete from public.stock_movements where reference_type = 'purchase' and reference_id = p_purchase_id;
  delete from public.stock_purchases where id = p_purchase_id;
  select coalesce(sum(base_quantity * unit_cost) / nullif(sum(base_quantity), 0), 0) into v_average from public.stock_purchases where ingredient_id = v_purchase.ingredient_id;
  update public.ingredients set current_stock = current_stock - v_purchase.base_quantity, average_cost = v_average where id = v_purchase.ingredient_id;
  perform public.refresh_product_cogs();
end; $$;

create or replace function public.delete_inventory_item(p_ingredient_id bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_manager() then raise exception 'Hanya owner atau manager yang dapat menghapus bahan'; end if;
  if exists (select 1 from public.stock_movements where ingredient_id = p_ingredient_id and type = 'sale') then
    raise exception 'Bahan tidak dapat dihapus karena sudah dipakai oleh transaksi';
  end if;
  delete from public.recipes where ingredient_id = p_ingredient_id;
  delete from public.stock_movements where ingredient_id = p_ingredient_id;
  delete from public.stock_purchases where ingredient_id = p_ingredient_id;
  delete from public.ingredients where id = p_ingredient_id;
  perform public.refresh_product_cogs();
end; $$;

grant execute on function public.remove_stock_purchase(bigint) to authenticated;
grant execute on function public.delete_inventory_item(bigint) to authenticated;
