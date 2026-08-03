-- NEFO F&B Role System Update - Migration 008
-- Replaces the legacy roles with a clearer crew structure:
--   owner (full control), barista (stock & menu ops), cashier (daily sales), chef (kitchen).
-- Legacy 'manager' users are migrated to 'barista'.
-- Run after 001-007.

-- 1. Create the new enum type with the desired values/order.
create type public.nefo_role_v2 as enum ('owner', 'barista', 'cashier', 'chef');

-- 2. Migrate the column using a temp type (safe: no CASCADE on the column).
alter table public.profiles
  alter column role drop default,
  alter column role type public.nefo_role_v2
  using case
    when role::text = 'manager' then 'barista'::public.nefo_role_v2
    else role::text::public.nefo_role_v2
  end;

-- 3. Swap in the new type and drop the old one.
drop type public.nefo_role;
alter type public.nefo_role_v2 rename to nefo_role;

-- 4. Restore the default and grants.
alter table public.profiles alter column role set default 'cashier'::public.nefo_role;
grant usage on type public.nefo_role to authenticated;

-- 5. is_manager() now covers owner + barista (barista replaces legacy manager).
create or replace function public.is_manager()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role in ('owner', 'barista'));
$$;

-- 6. Storage policies referenced "manager" in name only; the USING/WITH CHECK
--    clauses already call is_manager(), so they follow the new roles automatically.
