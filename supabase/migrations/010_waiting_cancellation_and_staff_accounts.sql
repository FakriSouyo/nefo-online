-- Run after 009. Cancels unpaid orders safely and lets owners provision staff.
create or replace function public.cancel_waiting_order(p_order_id bigint)
returns void language plpgsql security definer set search_path = public as $$
declare v_cashier uuid; v_movement record;
begin
  select cashier_id into v_cashier from public.orders where id = p_order_id and status = 'waiting' for update;
  if not found then raise exception 'Pesanan tunggu tidak ditemukan'; end if;
  if v_cashier <> auth.uid() and not public.is_manager() then raise exception 'Anda tidak dapat membatalkan pesanan ini'; end if;
  for v_movement in select id, ingredient_id, quantity from public.stock_movements where reference_type = 'order' and reference_id = p_order_id loop
    update public.ingredients set current_stock = current_stock - v_movement.quantity where id = v_movement.ingredient_id;
    delete from public.stock_movements where id = v_movement.id;
  end loop;
  delete from public.order_items where order_id = p_order_id;
  delete from public.orders where id = p_order_id;
  perform public.refresh_product_cogs();
end; $$;

create or replace function public.owner_create_staff(p_email text, p_password text, p_full_name text, p_role public.nefo_role)
returns uuid language plpgsql security definer set search_path = public, auth, extensions as $$
declare v_id uuid := gen_random_uuid(); v_email text := lower(trim(p_email));
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and role = 'owner') then raise exception 'Hanya owner yang dapat membuat akun karyawan'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Email tidak valid'; end if;
  if length(p_password) < 8 then raise exception 'Password minimal 8 karakter'; end if;
  if p_role = 'owner' then raise exception 'Owner tidak dapat membuat akun owner lain'; end if;
  if exists (select 1 from auth.users where email = v_email) then raise exception 'Email sudah terdaftar'; end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, crypt(p_password, gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('full_name', trim(p_full_name)), now(), now());
  insert into auth.identities (id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, jsonb_build_object('sub', v_id::text, 'email', v_email), 'email', v_id::text, now(), now(), now());
  update public.profiles set full_name = trim(p_full_name), role = p_role where id = v_id;
  return v_id;
end; $$;

grant execute on function public.cancel_waiting_order(bigint) to authenticated;
grant execute on function public.owner_create_staff(text, text, text, public.nefo_role) to authenticated;
