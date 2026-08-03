-- Run after 005. Provides transactional order deletion for the Riwayat page:
-- reverses stock movements, removes payments/items/order, then refreshes COGS.

create or replace function public.delete_order(p_order_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_movement record;
begin
  if not public.is_manager() then raise exception 'Hanya owner atau manager yang dapat menghapus transaksi'; end if;
  if not exists (select 1 from public.orders where id = p_order_id) then
    raise exception 'Transaksi tidak ditemukan';
  end if;
  -- Restore ingredient stock for every sale movement tied to this order.
  for v_movement in
    select id, ingredient_id, quantity from public.stock_movements
    where reference_type = 'order' and reference_id = p_order_id
  loop
    update public.ingredients
      set current_stock = current_stock - v_movement.quantity
      where id = v_movement.ingredient_id;
    delete from public.stock_movements where id = v_movement.id;
  end loop;
  delete from public.payments where order_id = p_order_id;
  delete from public.order_items where order_id = p_order_id;
  delete from public.orders where id = p_order_id;
  perform public.refresh_product_cogs();
end;
$$;

grant execute on function public.delete_order(bigint) to authenticated;
