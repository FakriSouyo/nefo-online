-- NEFO detailed stock units + one-shot ingredient creation with purchase info.
-- Run after 001-006. Extends base unit enum to gram/kg/liter/ml/pax/pcs and
-- lets managers create an ingredient with opening stock + latest purchase
-- (used to compute the base-unit average cost for COGS) in a single step.

alter type public.stock_unit add value if not exists 'kg';
alter type public.stock_unit add value if not exists 'ml';
alter type public.stock_unit add value if not exists 'pax';
alter type public.stock_input_unit add value if not exists 'ml';
alter type public.stock_input_unit add value if not exists 'pax';

-- Rewrite conversion: any base unit now accepts its compatible purchase units.
create or replace function public.to_base_quantity(p_qty numeric, p_input public.stock_input_unit, p_pack_size numeric, p_unit public.stock_unit)
returns numeric language plpgsql immutable as $$
declare v_factor numeric;
begin
  if p_input = 'pack' then
    if p_unit not in ('pcs', 'pax') or coalesce(p_pack_size, 0) <= 0 then
      raise exception 'Pack hanya berlaku untuk bahan pcs atau pax';
    end if;
    return p_qty * p_pack_size;
  end if;
  v_factor := case
    when p_unit = 'gram' and p_input = 'kg' then 1000
    when p_unit = 'kg' and p_input = 'gram' then 0.001
    when p_unit = 'liter' and p_input = 'ml' then 0.001
    when p_unit = 'ml' and p_input = 'liter' then 1000
    when p_unit = 'pcs' and p_input = 'pax' then 1
    when p_unit = 'pax' and p_input = 'pcs' then 1
    else null
  end;
  if v_factor is null then
    if p_input::text = p_unit::text then return p_qty; end if;
    raise exception 'Unit pembelian tidak sesuai unit bahan';
  end if;
  return p_qty * v_factor;
end; $$;

-- Create ingredient with opening stock, restock threshold, note and (optionally)
-- the latest purchase used to derive the base-unit average cost for COGS.
create or replace function public.create_ingredient_detail(
  p_name text,
  p_unit public.stock_unit,
  p_physical_stock numeric default 0,
  p_minimum_stock numeric default 0,
  p_note text default null,
  p_input_quantity numeric default null,
  p_input_unit public.stock_input_unit default null,
  p_pack_size numeric default null,
  p_total_price numeric default null
)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_id bigint; v_purchase_id bigint; v_base numeric; v_cost numeric;
begin
  if not public.is_manager() then raise exception 'Hanya owner atau manager yang dapat menambah bahan'; end if;
  if trim(coalesce(p_name, '')) = '' then raise exception 'Nama bahan wajib diisi'; end if;
  if exists (select 1 from public.ingredients where lower(name) = lower(trim(p_name))) then
    raise exception 'Nama bahan sudah ada';
  end if;
  if coalesce(p_physical_stock, 0) < 0 then raise exception 'Stok fisik tidak boleh negatif'; end if;
  if coalesce(p_minimum_stock, 0) < 0 then raise exception 'Batas restock tidak boleh negatif'; end if;

  if p_total_price is not null and p_total_price > 0 then
    if coalesce(p_input_quantity, 0) <= 0 then raise exception 'Jumlah beli harus lebih dari 0'; end if;
    v_base := public.to_base_quantity(p_input_quantity, p_input_unit, p_pack_size, p_unit);
    v_cost := round(p_total_price / v_base, 4);
  else
    v_base := 0; v_cost := 0;
  end if;

  insert into public.ingredients (name, unit, current_stock, minimum_stock, average_cost, note)
  values (trim(p_name), p_unit, coalesce(p_physical_stock, 0), coalesce(p_minimum_stock, 0), v_cost, p_note)
  returning id into v_id;

  if v_base > 0 then
    insert into public.stock_purchases (ingredient_id, purchased_at, input_quantity, input_unit, pack_size, total_price, base_quantity, unit_cost, note, created_by)
    values (v_id, current_date, p_input_quantity, p_input_unit, p_pack_size, p_total_price, v_base, v_cost, p_note, auth.uid())
    returning id into v_purchase_id;
    insert into public.stock_movements (ingredient_id, type, quantity, unit_cost, reference_type, reference_id, note, created_by)
    values (v_id, 'purchase', v_base, v_cost, 'purchase', v_purchase_id, p_note, auth.uid());
  end if;

  perform public.refresh_product_cogs();
  return v_id;
end; $$;

grant execute on function public.create_ingredient_detail(text, public.stock_unit, numeric, numeric, text, numeric, public.stock_input_unit, numeric, numeric) to authenticated;
