-- NEFO F&B extension: run after 001_nefo_fnb.sql in Supabase SQL Editor.
-- Adds staff profiles, menu imagery, and storage policies for the two buckets
-- that must already exist: `menupicture` and `profilepicture`.

alter table public.profiles
  add column if not exists gender text check (gender in ('male', 'female', 'prefer_not_to_say')),
  add column if not exists avatar_path text,
  add column if not exists phone text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.products
  add column if not exists image_path text,
  add column if not exists description text;

create policy "users update own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Storage paths are namespaced by the authenticated user for profile photos.
create policy "users read profile pictures" on storage.objects for select to authenticated using (bucket_id = 'profilepicture');
create policy "users upload own profile picture" on storage.objects for insert to authenticated with check (bucket_id = 'profilepicture' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users update own profile picture" on storage.objects for update to authenticated using (bucket_id = 'profilepicture' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users remove own profile picture" on storage.objects for delete to authenticated using (bucket_id = 'profilepicture' and (storage.foldername(name))[1] = auth.uid()::text);

-- Menu images are shared catalog assets; managers own write access.
create policy "users read menu pictures" on storage.objects for select to authenticated using (bucket_id = 'menupicture');
create policy "manager uploads menu pictures" on storage.objects for insert to authenticated with check (bucket_id = 'menupicture' and public.is_manager());
create policy "manager updates menu pictures" on storage.objects for update to authenticated using (bucket_id = 'menupicture' and public.is_manager());
create policy "manager removes menu pictures" on storage.objects for delete to authenticated using (bucket_id = 'menupicture' and public.is_manager());

-- Add NEFO's actual menu structure. Subcategories live in the category name so
-- the current POS model remains simple while filtering stays precise.
insert into public.categories (name, sort_order) values
  ('Coffee · Basic Coffee', 10), ('Coffee · Flavored Coffee', 20),
  ('Non Coffee', 30), ('Makanan · Nasi', 40), ('Makanan · Mie', 50),
  ('Snack', 60), ('Minuman Lainnya · Teh', 70), ('Minuman Lainnya · Jus', 80)
on conflict (name) do nothing;

insert into public.products (category_id, name, selling_price, emoji)
select c.id, v.name, v.price, v.emoji from (values
 ('Coffee · Basic Coffee','Neflo',15000,'☕'), ('Coffee · Basic Coffee','Milky Neflo',18000,'☕'), ('Coffee · Basic Coffee','Americano',16000,'☕'), ('Coffee · Basic Coffee','Americano Lemon',18000,'🍋'),
 ('Coffee · Flavored Coffee','Chizzy',20000,'☕'), ('Coffee · Flavored Coffee','Karamel',20000,'☕'), ('Coffee · Flavored Coffee','Vinny',20000,'☕'),
 ('Non Coffee','Choco',18000,'🥤'), ('Non Coffee','Belly (Strawberry)',18000,'🍓'), ('Non Coffee','Matcha',18000,'🍵'), ('Non Coffee','Min (Taro)',18000,'🟣'), ('Non Coffee','Toro (Tropical Mix)',18000,'🍹'),
 ('Makanan · Nasi','Nasi Lalap',18000,'🍽️'), ('Makanan · Nasi','Nasi Goreng',18000,'🍛'), ('Makanan · Nasi','Nasi Goreng Spesial',22000,'🍛'),
 ('Makanan · Mie','Mie Goreng',16000,'🍜'), ('Makanan · Mie','Mie Goreng Spesial',20000,'🍜'), ('Makanan · Mie','Indomie Goreng',12000,'🍜'), ('Makanan · Mie','Indomie Kuah',12000,'🍜'),
 ('Snack','Kentang Goreng',12000,'🍟'), ('Snack','Mix Platter',22000,'🍟'), ('Snack','Roti Bakar',14000,'🍞'),
 ('Minuman Lainnya · Teh','Teh Hangat',6000,'🧃'), ('Minuman Lainnya · Teh','Teh Dingin',7000,'🧃'), ('Minuman Lainnya · Teh','Teh Tarik Hangat',10000,'🧋'), ('Minuman Lainnya · Teh','Teh Tarik Dingin',12000,'🧋'),
 ('Minuman Lainnya · Jus','Alpukat',15000,'🥑'), ('Minuman Lainnya · Jus','Apel',15000,'🍎'), ('Minuman Lainnya · Jus','Mangga',15000,'🥭'), ('Minuman Lainnya · Jus','Naga',15000,'🐉')
) as v(category, name, price, emoji) join public.categories c on c.name = v.category
where not exists (select 1 from public.products p where p.name = v.name);
