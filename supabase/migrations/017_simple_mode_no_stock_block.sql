-- Run after 016. Switches COGS to a passive, display-only role.
--
-- What changed:
--   1. checkout_order() / create_waiting_order() no longer raise
--      "Stok bahan tidak mencukupi" — an empty pantry never blocks the
--      cashier from completing a sale (simple-mode workflow: profit =
--      income - expenses).
--   2. Ingredient stock is still deducted best-effort and clamped at 0,
--      so the Stok page and HPP keep working without the sale failing.
--      stock_movements records only the amount actually deducted, so
--      cancel_waiting_order() / delete_order() restore stock exactly.
--   3. cogs_at_sale and refresh_product_cogs() are untouched — COGS/HPP
--      stays visible in reports as display-only data.

create or replace function public.checkout_order(p_order_number text, p_items jsonb, p_method public.payment_method, p_cash_received numeric default null, p_discount numeric default 0)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_order_id bigint;
  v_subtotal numeric;
  v_total numeric;
  v_item record;
  v_recipe record;
  v_deduct numeric;
begin
  select coalesce(sum((p->>'quantity')::integer * pr.selling_price), 0)
    into v_subtotal
    from jsonb_array_elements(p_items) p
    join public.products pr on pr.id = (p->>'product_id')::bigint and pr.active;
  if v_subtotal = 0 then raise exception 'Pesanan tidak memiliki menu aktif'; end if;
  v_total := v_subtotal - greatest(p_discount, 0);
  if v_total < 0 then raise exception 'Diskon melebihi subtotal'; end if;
  if p_method = 'cash' and coalesce(p_cash_received, 0) < v_total then
    raise exception 'Nominal cash tidak mencukupi';
  end if;

  insert into public.orders (order_number, subtotal, discount, total, cashier_id)
  values (p_order_number, v_subtotal, p_discount, v_total, auth.uid())
  returning id into v_order_id;

  for v_item in
    select (p->>'product_id')::bigint as product_id,
           (p->>'quantity')::integer as quantity,
           coalesce(p->>'note', '') as note
    from jsonb_array_elements(p_items) p
  loop
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, note, cogs_at_sale)
    select v_order_id, pr.id, pr.name, pr.selling_price, v_item.quantity, nullif(v_item.note, ''), pr.cogs
    from public.products pr
    where pr.id = v_item.product_id and pr.active;

    for v_recipe in
      select r.ingredient_id, r.quantity
      from public.recipes r
      where r.product_id = v_item.product_id
    loop
      -- Best-effort deduction: sell anyway when stock runs out, never go
      -- below zero, and record only what was actually deducted so stock
      -- restoration on cancel/delete stays exact.
      select current_stock into v_deduct
      from public.ingredients
      where id = v_recipe.ingredient_id
      for update;
      v_deduct := least(coalesce(v_deduct, 0), v_recipe.quantity * v_item.quantity);
      if v_deduct > 0 then
        update public.ingredients set current_stock = current_stock - v_deduct where id = v_recipe.ingredient_id;
        insert into public.stock_movements (ingredient_id, type, quantity, reference_type, reference_id, note, created_by)
        values (v_recipe.ingredient_id, 'sale', -v_deduct, 'order', v_order_id, 'Pemakaian otomatis POS', auth.uid());
      end if;
    end loop;
  end loop;

  insert into public.payments (order_id, method, amount, cash_received)
  values (v_order_id, p_method, v_total, p_cash_received);
  update public.orders set status = 'paid' where id = v_order_id;
  perform public.refresh_product_cogs();
  return v_order_id;
end; $$;

create or replace function public.create_waiting_order(p_order_number text, p_items jsonb, p_discount numeric default 0)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_order_id bigint;
  v_subtotal numeric;
  v_total numeric;
  v_item record;
  v_recipe record;
  v_deduct numeric;
begin
  select coalesce(sum((p->>'quantity')::integer * pr.selling_price), 0)
    into v_subtotal
    from jsonb_array_elements(p_items) p
    join public.products pr on pr.id = (p->>'product_id')::bigint and pr.active;
  if v_subtotal = 0 then raise exception 'Pesanan tidak memiliki menu aktif'; end if;
  v_total := v_subtotal - greatest(p_discount, 0);
  if v_total < 0 then raise exception 'Diskon melebihi subtotal'; end if;

  insert into public.orders (order_number, subtotal, discount, total, status, cashier_id)
  values (p_order_number, v_subtotal, p_discount, v_total, 'waiting', auth.uid())
  returning id into v_order_id;

  for v_item in
    select (p->>'product_id')::bigint as product_id,
           (p->>'quantity')::integer as quantity,
           coalesce(p->>'note', '') as note
    from jsonb_array_elements(p_items) p
  loop
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, note, cogs_at_sale)
    select v_order_id, pr.id, pr.name, pr.selling_price, v_item.quantity, nullif(v_item.note, ''), pr.cogs
    from public.products pr
    where pr.id = v_item.product_id and pr.active;

    for v_recipe in
      select r.ingredient_id, r.quantity
      from public.recipes r
      where r.product_id = v_item.product_id
    loop
      select current_stock into v_deduct
      from public.ingredients
      where id = v_recipe.ingredient_id
      for update;
      v_deduct := least(coalesce(v_deduct, 0), v_recipe.quantity * v_item.quantity);
      if v_deduct > 0 then
        update public.ingredients set current_stock = current_stock - v_deduct where id = v_recipe.ingredient_id;
        insert into public.stock_movements (ingredient_id, type, quantity, reference_type, reference_id, note, created_by)
        values (v_recipe.ingredient_id, 'sale', -v_deduct, 'order', v_order_id, 'Pemakaian otomatis POS', auth.uid());
      end if;
    end loop;
  end loop;

  return v_order_id;
end; $$;
