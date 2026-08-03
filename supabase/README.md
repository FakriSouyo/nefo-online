# Supabase setup

NEFO F&B is a desktop Electron application with Supabase as its central data
store. The SQL migrations are intentionally kept as plain files so they can be
run manually from **Supabase Dashboard > SQL Editor**, like the Boendjaya
project.

## First installation

1. Create a new Supabase project.
2. Open SQL Editor and run `migrations/001_nefo_fnb.sql` once, from top to
   bottom.
3. Copy `.env.example` to `.env` in the project root.
4. Fill `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from Project Settings
   > API. Never use the service-role key in this desktop app.
5. Create the first user in **Authentication > Users**. The migration creates
   its cashier profile automatically. Promote the user with the SQL command at
   the bottom of the migration.
6. Restart `npm run dev:renderer`.

The migration creates sample categories, menu items, ingredients, recipes, and
all POS functions. Remove the seed section before production if you want an
empty outlet.

## Security model

Supabase Auth owns user identities. New Auth users receive a cashier profile
automatically; use the profile update SQL at the bottom of the migration to
promote trusted owners or managers. The database
uses RLS and database functions for stock purchases and checkout so the client
cannot alter stock or COGS with direct updates.
