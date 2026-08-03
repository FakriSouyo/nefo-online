-- Run after 008. Persists dine-in orders that are awaiting payment.
alter table public.orders drop constraint orders_status_check;
alter table public.orders add constraint orders_status_check check (status in ('open', 'waiting', 'paid', 'cancelled'));

create or replace function public.create_waiting_order(p_order_number text, p_items jsonb, p_discount numeric default 0)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_order_id bigint; v_subtotal numeric; v_total numeric; v_item record; v_recipe record;
begin
  select coalesce(sum((p->>'quantity')::integer * pr.selling_price), 0) into v_subtotal from jsonb_array_elements(p_items) p join public.products pr on pr.id = (p->>'product_id')::bigint and pr.active;
  if v_subtotal = 0 then raise exception 'Pesanan tidak memiliki menu aktif'; end if;
  v_total := v_subtotal - greatest(p_discount, 0);
  if v_total < 0 then raise exception 'Diskon melebihi subtotal'; end if;
  insert into public.orders (order_number, subtotal, discount, total, status, cashier_id) values (p_order_number, v_subtotal, p_discount, v_total, 'waiting', auth.uid()) returning id into v_order_id;
  for v_item in select (p->>'product_id')::bigint as product_id, (p->>'quantity')::integer as quantity, coalesce(p->>'note', '') as note from jsonb_array_elements(p_items) p loop
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, note, cogs_at_sale) select v_order_id, pr.id, pr.name, pr.selling_price, v_item.quantity, nullif(v_item.note, ''), pr.cogs from public.products pr where pr.id = v_item.product_id and pr.active;
    for v_recipe in select r.ingredient_id, r.quantity from public.recipes r where r.product_id = v_item.product_id loop
      update public.ingredients set current_stock = current_stock - (v_recipe.quantity * v_item.quantity) where id = v_recipe.ingredient_id and current_stock >= v_recipe.quantity * v_item.quantity;
      if not found then raise exception 'Stok bahan tidak mencukupi'; end if;
      insert into public.stock_movements (ingredient_id, type, quantity, reference_type, reference_id, note, created_by) values (v_recipe.ingredient_id, 'sale', -(v_recipe.quantity * v_item.quantity), 'order', v_order_id, 'Pemakaian otomatis POS', auth.uid());
    end loop;
  end loop;
  return v_order_id;
end; $$;

create or replace function public.pay_waiting_order(p_order_id bigint, p_method public.payment_method, p_cash_received numeric default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_total numeric; v_cashier uuid;
begin
  select total, cashier_id into v_total, v_cashier from public.orders where id = p_order_id and status = 'waiting' for update;
  if not found then raise exception 'Pesanan tunggu tidak ditemukan'; end if;
  if v_cashier <> auth.uid() and not public.is_manager() then raise exception 'Anda tidak dapat membayar pesanan ini'; end if;
  if p_method = 'cash' and coalesce(p_cash_received, 0) < v_total then raise exception 'Nominal cash tidak mencukupi'; end if;
  insert into public.payments (order_id, method, amount, cash_received) values (p_order_id, p_method, v_total, p_cash_received);
  update public.orders set status = 'paid' where id = p_order_id;
end; $$;

grant execute on function public.create_waiting_order(text, jsonb, numeric) to authenticated;
grant execute on function public.pay_waiting_order(bigint, public.payment_method, numeric) to authenticated;
