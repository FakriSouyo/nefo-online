-- NEFO F&B Desktop · Supabase schema
-- Run this entire file manually in Supabase Dashboard > SQL Editor.

create type public.nefo_role as enum ('owner', 'manager', 'cashier');
create type public.payment_method as enum ('cash', 'qris');
create type public.stock_unit as enum ('gram', 'pcs', 'liter');
create type public.stock_input_unit as enum ('gram', 'kg', 'pcs', 'pack', 'liter');
create type public.stock_movement_type as enum ('purchase', 'sale', 'waste', 'adjustment');

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  role public.nefo_role not null default 'cashier',
  created_at timestamptz not null default now()
);

-- Every authenticated desktop user needs a matching profile because checkout
-- records the authenticated cashier. New accounts start as cashier; promote
-- trusted administrators explicitly from SQL Editor after creating them.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create table public.outlet_settings (
  id boolean primary key default true check (id),
  outlet_name text not null default 'NEFO F&B',
  outlet_address text not null default '',
  outlet_phone text not null default '',
  daily_revenue_target numeric(12,2) not null default 0 check (daily_revenue_target >= 0),
  updated_at timestamptz not null default now()
);
insert into public.outlet_settings (id) values (true);

create table public.categories (
  id bigint generated always as identity primary key,
  name text not null unique,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.products (
  id bigint generated always as identity primary key,
  category_id bigint references public.categories on delete set null,
  name text not null,
  selling_price numeric(12,2) not null check (selling_price >= 0),
  cogs numeric(12,2) not null default 0,
  emoji text not null default '🍽️',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.ingredients (
  id bigint generated always as identity primary key,
  name text not null unique,
  unit public.stock_unit not null,
  current_stock numeric(14,3) not null default 0 check (current_stock >= 0),
  minimum_stock numeric(14,3) not null default 0 check (minimum_stock >= 0),
  average_cost numeric(14,4) not null default 0 check (average_cost >= 0),
  note text,
  created_at timestamptz not null default now()
);

create table public.recipes (
  id bigint generated always as identity primary key,
  product_id bigint not null references public.products on delete cascade,
  ingredient_id bigint not null references public.ingredients on delete restrict,
  quantity numeric(12,3) not null check (quantity > 0),
  unique (product_id, ingredient_id)
);

create table public.stock_purchases (
  id bigint generated always as identity primary key,
  ingredient_id bigint not null references public.ingredients on delete restrict,
  purchased_at date not null default current_date,
  input_quantity numeric(14,3) not null check (input_quantity > 0),
  input_unit public.stock_input_unit not null,
  pack_size numeric(14,3),
  total_price numeric(12,2) not null check (total_price >= 0),
  base_quantity numeric(14,3) not null check (base_quantity > 0),
  unit_cost numeric(14,4) not null check (unit_cost >= 0),
  note text,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now(),
  check (input_unit <> 'pack' or (pack_size is not null and pack_size > 0))
);

create table public.orders (
  id bigint generated always as identity primary key,
  order_number text not null unique,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  discount numeric(12,2) not null default 0 check (discount >= 0),
  total numeric(12,2) not null check (total >= 0),
  status text not null default 'open' check (status in ('open', 'paid', 'cancelled')),
  cashier_id uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.order_items (
  id bigint generated always as identity primary key,
  order_id bigint not null references public.orders on delete cascade,
  product_id bigint references public.products on delete set null,
  product_name text not null,
  unit_price numeric(12,2) not null,
  quantity integer not null check (quantity > 0),
  note text,
  cogs_at_sale numeric(12,2) not null default 0
);

create table public.payments (
  id bigint generated always as identity primary key,
  order_id bigint not null unique references public.orders on delete cascade,
  method public.payment_method not null,
  amount numeric(12,2) not null,
  cash_received numeric(12,2),
  paid_at timestamptz not null default now()
);

create table public.stock_movements (
  id bigint generated always as identity primary key,
  ingredient_id bigint not null references public.ingredients on delete restrict,
  type public.stock_movement_type not null,
  quantity numeric(14,3) not null,
  unit_cost numeric(14,4),
  reference_type text,
  reference_id bigint,
  note text,
  created_by uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);

create table public.notifications (
  id bigint generated always as identity primary key,
  type text not null,
  title text not null,
  body text,
  ingredient_id bigint references public.ingredients on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('owner', 'manager'));
$$;

create or replace function public.to_base_quantity(p_qty numeric, p_input public.stock_input_unit, p_pack_size numeric, p_unit public.stock_unit)
returns numeric language plpgsql immutable as $$
begin
  if p_input = 'pack' then
    if p_unit <> 'pcs' or coalesce(p_pack_size, 0) <= 0 then raise exception 'Pack hanya berlaku untuk bahan pcs'; end if;
    return p_qty * p_pack_size;
  end if;
  if p_input = 'kg' then
    if p_unit <> 'gram' then raise exception 'Kg hanya berlaku untuk bahan gram'; end if;
    return p_qty * 1000;
  end if;
  if p_input::text <> p_unit::text then raise exception 'Unit pembelian tidak sesuai unit bahan'; end if;
  return p_qty;
end; $$;

create or replace function public.refresh_product_cogs(p_product_id bigint default null)
returns void language sql security definer set search_path = public as $$
  update public.products p set cogs = coalesce((
    select sum(r.quantity * i.average_cost) from public.recipes r join public.ingredients i on i.id = r.ingredient_id where r.product_id = p.id
  ), 0) where p_product_id is null or p.id = p_product_id;
$$;

create or replace function public.record_stock_purchase(p_ingredient_id bigint, p_purchased_at date, p_input_quantity numeric, p_input_unit public.stock_input_unit, p_pack_size numeric, p_total_price numeric, p_note text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_ing public.ingredients%rowtype; v_base numeric; v_cost numeric; v_id bigint;
begin
  select * into v_ing from public.ingredients where id = p_ingredient_id for update;
  if not found then raise exception 'Bahan tidak ditemukan'; end if;
  v_base := public.to_base_quantity(p_input_quantity, p_input_unit, p_pack_size, v_ing.unit);
  v_cost := round(p_total_price / v_base, 4);
  insert into public.stock_purchases (ingredient_id, purchased_at, input_quantity, input_unit, pack_size, total_price, base_quantity, unit_cost, note, created_by)
  values (p_ingredient_id, p_purchased_at, p_input_quantity, p_input_unit, p_pack_size, p_total_price, v_base, v_cost, p_note, auth.uid()) returning id into v_id;
  update public.ingredients set average_cost = round(((current_stock * average_cost) + (v_base * v_cost)) / nullif(current_stock + v_base, 0), 4), current_stock = current_stock + v_base where id = p_ingredient_id;
  insert into public.stock_movements (ingredient_id, type, quantity, unit_cost, reference_type, reference_id, note, created_by) values (p_ingredient_id, 'purchase', v_base, v_cost, 'purchase', v_id, p_note, auth.uid());
  perform public.refresh_product_cogs(); return v_id;
end; $$;

create or replace function public.checkout_order(p_order_number text, p_items jsonb, p_method public.payment_method, p_cash_received numeric default null, p_discount numeric default 0)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_order_id bigint; v_subtotal numeric; v_total numeric; v_item record; v_recipe record;
begin
  select coalesce(sum((p->>'quantity')::integer * pr.selling_price), 0) into v_subtotal from jsonb_array_elements(p_items) p join public.products pr on pr.id = (p->>'product_id')::bigint and pr.active;
  if v_subtotal = 0 then raise exception 'Pesanan tidak memiliki menu aktif'; end if;
  v_total := v_subtotal - greatest(p_discount, 0);
  if v_total < 0 then raise exception 'Diskon melebihi subtotal'; end if;
  if p_method = 'cash' and coalesce(p_cash_received, 0) < v_total then raise exception 'Nominal cash tidak mencukupi'; end if;
  insert into public.orders (order_number, subtotal, discount, total, cashier_id) values (p_order_number, v_subtotal, p_discount, v_total, auth.uid()) returning id into v_order_id;
  for v_item in select (p->>'product_id')::bigint as product_id, (p->>'quantity')::integer as quantity, coalesce(p->>'note', '') as note from jsonb_array_elements(p_items) p loop
    insert into public.order_items (order_id, product_id, product_name, unit_price, quantity, note, cogs_at_sale)
    select v_order_id, pr.id, pr.name, pr.selling_price, v_item.quantity, nullif(v_item.note, ''), pr.cogs from public.products pr where pr.id = v_item.product_id and pr.active;
    for v_recipe in select r.ingredient_id, r.quantity from public.recipes r where r.product_id = v_item.product_id loop
      update public.ingredients set current_stock = current_stock - (v_recipe.quantity * v_item.quantity) where id = v_recipe.ingredient_id and current_stock >= v_recipe.quantity * v_item.quantity;
      if not found then raise exception 'Stok bahan tidak mencukupi'; end if;
      insert into public.stock_movements (ingredient_id, type, quantity, reference_type, reference_id, note, created_by) values (v_recipe.ingredient_id, 'sale', -(v_recipe.quantity * v_item.quantity), 'order', v_order_id, 'Pemakaian otomatis POS', auth.uid());
    end loop;
  end loop;
  insert into public.payments (order_id, method, amount, cash_received) values (v_order_id, p_method, v_total, p_cash_received);
  update public.orders set status = 'paid' where id = v_order_id;
  perform public.refresh_product_cogs(); return v_order_id;
end; $$;

alter table public.profiles enable row level security;
alter table public.outlet_settings enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.ingredients enable row level security;
alter table public.recipes enable row level security;
alter table public.stock_purchases enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.stock_movements enable row level security;
alter table public.notifications enable row level security;

create policy "authenticated can read app data" on public.categories for select to authenticated using (true);
create policy "authenticated can read products" on public.products for select to authenticated using (true);
create policy "authenticated can read ingredients" on public.ingredients for select to authenticated using (true);
create policy "authenticated can read recipes" on public.recipes for select to authenticated using (true);
create policy "authenticated can read purchases" on public.stock_purchases for select to authenticated using (true);
create policy "authenticated can read orders" on public.orders for select to authenticated using (cashier_id = auth.uid() or public.is_manager());
create policy "authenticated can read order items" on public.order_items for select to authenticated using (true);
create policy "authenticated can read payments" on public.payments for select to authenticated using (true);
create policy "authenticated can read movements" on public.stock_movements for select to authenticated using (true);
create policy "authenticated can read notifications" on public.notifications for select to authenticated using (true);
create policy "manager manages catalog" on public.categories for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "manager manages products" on public.products for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "manager manages ingredients" on public.ingredients for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "manager manages recipes" on public.recipes for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "manager updates settings" on public.outlet_settings for all to authenticated using (public.is_manager()) with check (public.is_manager());
create policy "users read own profile" on public.profiles for select to authenticated using (id = auth.uid());
create policy "users read outlet settings" on public.outlet_settings for select to authenticated using (true);

grant execute on function public.record_stock_purchase(bigint, date, numeric, public.stock_input_unit, numeric, numeric, text) to authenticated;
grant execute on function public.checkout_order(text, jsonb, public.payment_method, numeric, numeric) to authenticated;

alter publication supabase_realtime add table public.ingredients, public.orders, public.notifications;

-- Create your first user in Authentication > Users, then promote it:
-- update public.profiles set full_name = 'Owner NEFO', role = 'owner' where id = 'AUTH_USER_UUID';
