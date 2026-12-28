-- A stand-in for what a Supabase project already has before the first
-- migration runs: the API roles, the auth schema the migrations refer to,
-- and Supabase's default grants on new tables. For scratch databases only
-- (the checks on GitHub, or a laptop). Never run it on the hosted project.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create role authenticator login noinherit;
grant anon, authenticated, service_role to authenticator;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text
);
-- What the request's sign-in says, as the API hands it to the database.
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- On Supabase a new table in public is open to the API roles, and row level
-- security does the guarding. The migrations are written against that.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
