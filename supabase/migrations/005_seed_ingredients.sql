-- Run after 004. Seeds NEFO's raw material inventory with sensible base units,
-- starting stock, restock thresholds, and estimated average costs so COGS and
-- low-stock alerts work out of the box. Also unlocks notification read-state.

insert into public.ingredients (name, unit, current_stock, minimum_stock, average_cost, note) values
  ('Coffee Beans', 'gram', 5000, 1000, 80, 'Biji kopi medium roast, beli per kg'),
  ('Fresh Milk', 'liter', 20, 5, 25000, 'Susu segar untuk semua menu kopi'),
  ('Palm Sugar Syrup', 'liter', 10, 2, 40000, 'Sirup gula aren cair'),
  ('Vanilla Syrup', 'liter', 10, 2, 45000, 'Sirup vanilla untuk Milky Neflo'),
  ('Caramel Syrup', 'liter', 10, 2, 45000, 'Sirup karamel untuk Karamel'),
  ('Lemon Syrup', 'liter', 10, 2, 40000, 'Sirup lemon untuk Americano Lemon'),
  ('Chocolate Powder', 'gram', 3000, 500, 90, 'Bubuk coklat untuk Choco'),
  ('Matcha Powder', 'gram', 2000, 500, 150, 'Bubuk matcha premium'),
  ('Taro Powder', 'gram', 2000, 500, 120, 'Bubuk talas untuk Min (Taro)'),
  ('Strawberry Syrup', 'liter', 10, 2, 40000, 'Sirup strawberry untuk Belly'),
  ('Cream Cheese', 'gram', 2000, 500, 100, 'Cream cheese untuk Chizzy'),
  ('Es Batu', 'gram', 5000, 1000, 5, 'Es batu kristal, beli per kg'),
  ('Air Mineral', 'liter', 48, 12, 3000, 'Air mineral kemasan'),
  ('Beras', 'gram', 20000, 5000, 15, 'Beras premium untuk menu nasi'),
  ('Ayam Fillet', 'gram', 10000, 3000, 40, 'Fillet ayam untuk nasi dan mie'),
  ('Telur', 'pcs', 120, 30, 2500, 'Telur ayam untuk nasi, mie, roti'),
  ('Mie Telur', 'gram', 10000, 2000, 30, 'Mie telur basah untuk Mie Goreng'),
  ('Indomie Goreng', 'pcs', 48, 12, 3500, 'Indomie goreng per pcs'),
  ('Indomie Kuah', 'pcs', 48, 12, 3500, 'Indomie kuah per pcs'),
  ('Minyak Goreng', 'liter', 10, 3, 20000, 'Minyak goreng untuk semua gorengan')
on conflict (name) do update
  set current_stock = excluded.current_stock,
      minimum_stock = excluded.minimum_stock,
      average_cost = excluded.average_cost;

-- Notifications are shared operational alerts; any staff can flip the read flag.
create policy "authenticated can mark notifications read" on public.notifications
  for update to authenticated using (true) with check (true);

-- Raise a low-stock notification whenever an ingredient crosses its threshold.
create or replace function public.notify_low_stock()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.current_stock <= new.minimum_stock
     and not exists (select 1 from public.notifications
                     where ingredient_id = new.id and type = 'low_stock' and is_read = false) then
    insert into public.notifications (type, title, body, ingredient_id)
    values ('low_stock', 'Stok menipis', new.name || ' tersisa ' || new.current_stock || ' ' || new.unit || '.', new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_notify_low_stock on public.ingredients;
create trigger trg_notify_low_stock
  after insert or update of current_stock on public.ingredients
  for each row execute procedure public.notify_low_stock();
