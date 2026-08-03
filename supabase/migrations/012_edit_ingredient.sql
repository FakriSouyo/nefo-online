-- Run after 011. Lets managers edit ingredient metadata and adjust physical stock.
create or replace function public.update_ingredient_detail(
  p_ingredient_id bigint,
  p_name text,
  p_minimum_stock numeric default null,
  p_note text default null,
  p_physical_stock numeric default null
)
returns void language plpgsql security definer set search_path = public as $$
declare v_old_stock numeric;
begin
  if not public.is_manager() then raise exception 'Hanya owner atau manager yang dapat mengubah bahan'; end if;
  if not exists (select 1 from public.ingredients where id = p_ingredient_id) then
    raise exception 'Bahan tidak ditemukan';
  end if;
  if trim(coalesce(p_name, '')) = '' then raise exception 'Nama bahan wajib diisi'; end if;
  if exists (select 1 from public.ingredients where lower(name) = lower(trim(p_name)) and id <> p_ingredient_id) then
    raise exception 'Nama bahan sudah digunakan';
  end if;
  if coalesce(p_minimum_stock, 0) < 0 then raise exception 'Batas restock tidak boleh negatif'; end if;
  if p_physical_stock is not null and p_physical_stock < 0 then raise exception 'Stok tidak boleh negatif'; end if;

  select current_stock into v_old_stock from public.ingredients where id = p_ingredient_id;

  update public.ingredients
  set name = trim(p_name),
      minimum_stock = coalesce(p_minimum_stock, minimum_stock),
      note = p_note
  where id = p_ingredient_id;

  if p_physical_stock is not null and p_physical_stock <> v_old_stock then
    insert into public.stock_movements (ingredient_id, type, quantity, unit_cost, reference_type, note, created_by)
    values (p_ingredient_id, 'adjustment', p_physical_stock - v_old_stock, null, 'adjustment', 'Penyesuaian stok manual', auth.uid());
    update public.ingredients set current_stock = p_physical_stock where id = p_ingredient_id;
  end if;
end; $$;

grant execute on function public.update_ingredient_detail(bigint, text, numeric, text, numeric) to authenticated;
