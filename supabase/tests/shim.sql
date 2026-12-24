-- The slice of Supabase the migrations and supabase/tests/accounts.sql need, for a plain Postgres server (CI, local).
-- check:accounts applies it only when the database has no `auth` schema, so a real `supabase start` database runs as is.
-- auth.uid() and auth.jwt() read the request claims the way Supabase's own definitions do.
-- Roles are cluster-wide: a second run on the same server finds them already there.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key, email text);
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid
$$;
grant execute on all functions in schema auth to anon, authenticated;
