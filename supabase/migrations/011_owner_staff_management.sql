-- Run after 010. Lets owners list staff accounts and reset a forgotten password.
drop function if exists public.owner_list_staff();
create or replace function public.owner_list_staff()
returns table (id uuid, email text, full_name text, role text, gender text, phone text, avatar_path text, created_at timestamptz)
language plpgsql security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner') then
    raise exception 'Hanya owner yang dapat melihat daftar karyawan';
  end if;
  return query
    select p.id, u.email::text, p.full_name, p.role::text, p.gender, p.phone, p.avatar_path, u.created_at
    from public.profiles p
    join auth.users u on u.id = p.id
    where p.id <> auth.uid()
    order by p.full_name;
end; $$;

create or replace function public.owner_reset_password(p_user_id uuid, p_new_password text)
returns void
language plpgsql security definer set search_path = public, auth, extensions as $$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'owner') then
    raise exception 'Hanya owner yang dapat mengganti password karyawan';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'Untuk akun sendiri gunakan menu ganti password';
  end if;
  if not exists (select 1 from public.profiles where id = p_user_id) then
    raise exception 'Karyawan tidak ditemukan';
  end if;
  if length(p_new_password) < 8 then
    raise exception 'Password minimal 8 karakter';
  end if;
  update auth.users set encrypted_password = crypt(p_new_password, gen_salt('bf')), updated_at = now() where id = p_user_id;
  delete from auth.sessions where user_id = p_user_id;
end; $$;

grant execute on function public.owner_list_staff() to authenticated;
grant execute on function public.owner_reset_password(uuid, text) to authenticated;
