-- Run after 012. Adds barista & chef roles that the UI already offers,
-- so owner_create_staff can provision those accounts.
alter type public.nefo_role add value if not exists 'barista';
alter type public.nefo_role add value if not exists 'chef';
