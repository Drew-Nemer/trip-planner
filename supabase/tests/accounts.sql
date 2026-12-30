-- Access rules for saving a household to a Google account
-- (migrations 20261228120000_accounts and 20261228210000_account_person).
-- Proves that signing in opens nothing
-- by itself, that an account reads only the households saved to it, and that
-- the private link works exactly as before.
--
-- Run against a scratch database that has every migration applied and the
-- Supabase roles (anon, authenticated) and auth schema in place:
--   psql -d <scratch database> -f supabase/tests/accounts.sql
-- Everything happens inside one transaction that is rolled back at the end.
-- The last line reads "TOTAL n of n passed".

\set ON_ERROR_STOP 1
\set QUIET 1
\pset format unaligned
\pset tuples_only on
begin;
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'maya@example.com'),
  ('00000000-0000-0000-0000-0000000000a2', 'sam@example.com');
insert into public.spaces (id, access_key, name) values
  ('00000000-0000-0000-0000-00000000000a', 'key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'A'),
  ('00000000-0000-0000-0000-00000000000b', 'key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'B');
insert into public.people (id, space_id, name) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Maya'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000b', 'Lee');
insert into public.trips (space_id, name, start_date, end_date) values
  ('00000000-0000-0000-0000-00000000000a', 'Trip A', '2027-01-01', '2027-01-03'),
  ('00000000-0000-0000-0000-00000000000b', 'Trip B', '2027-01-01', '2027-01-03');
insert into public.stops (space_id, trip_id, place, arrive_on)
  select space_id, id, 'Stop of ' || name, start_date from public.trips;

create table pg_temp.results (n serial, test text, pass boolean);
grant all on pg_temp.results to anon, authenticated;
grant usage on sequence pg_temp.results_n_seq to anon, authenticated;

create function pg_temp.be(role_name text, user_id text, email text, space_key text) returns void language plpgsql as $$
begin
  perform set_config('role', role_name, true);
  perform set_config('request.jwt.claims', case when user_id is null then '' else json_build_object('sub', user_id, 'email', email, 'role', role_name)::text end, true);
  perform set_config('request.headers', case when space_key is null then '{}' else json_build_object('x-space-key', space_key)::text end, true);
end $$;
-- True when the statement is refused outright or changes nothing.
create function pg_temp.refused(statement text) returns boolean language plpgsql as $$
declare changed bigint;
begin
  execute statement;
  get diagnostics changed = row_count;
  return changed = 0;
exception when insufficient_privilege or check_violation or foreign_key_violation then return true;
end $$;
create function pg_temp.check(test text, pass boolean) returns void language sql as $$
  insert into pg_temp.results (test, pass) values (test, pass)
$$;

\set maya '''00000000-0000-0000-0000-0000000000a1'''
\set sam '''00000000-0000-0000-0000-0000000000a2'''
\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

-- Not signed in, holding the key: cannot save an account.
select pg_temp.be('anon', null, null, :keyA);
select pg_temp.check('not signed in cannot save an account', pg_temp.refused($$insert into public.space_accounts (space_id) values ('00000000-0000-0000-0000-00000000000a')$$));

-- Signed in without any key: nothing opens.
select pg_temp.be('authenticated', :maya, 'maya@example.com', null);
select pg_temp.check('signed in without a key cannot save', pg_temp.refused($$insert into public.space_accounts (space_id) values ('00000000-0000-0000-0000-00000000000a')$$));
select pg_temp.check('signed in without a key sees no spaces', (select count(*) = 0 from public.spaces));
select pg_temp.check('signed in without a key sees no trips', (select count(*) = 0 from public.trips));

-- Signed in with space A's key: can save only themselves, only to A.
select pg_temp.be('authenticated', :maya, 'maya@example.com', :keyA);
select pg_temp.check('cannot save someone else''s account', pg_temp.refused($$insert into public.space_accounts (space_id, user_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a2')$$));
select pg_temp.check('cannot save under another email', pg_temp.refused($$insert into public.space_accounts (space_id, email) values ('00000000-0000-0000-0000-00000000000a', 'sam@example.com')$$));
select pg_temp.check('cannot save a space whose key was not sent', pg_temp.refused($$insert into public.space_accounts (space_id) values ('00000000-0000-0000-0000-00000000000b')$$));
insert into public.space_accounts (space_id) values ('00000000-0000-0000-0000-00000000000a');
select pg_temp.check('saves with own id and email', (select count(*) = 1 from public.space_accounts where user_id = :maya and email = 'maya@example.com'));
insert into public.space_accounts (space_id) values ('00000000-0000-0000-0000-00000000000a') on conflict do nothing;
select pg_temp.check('saving twice changes nothing', (select count(*) = 1 from public.space_accounts));
select pg_temp.check('a saved row cannot be edited', pg_temp.refused($$update public.space_accounts set email = 'x@example.com'$$));

-- "This is me": which person of the household the account is.
select pg_temp.check('an account can say which person it is', not pg_temp.refused($$update public.space_accounts set person_id = '00000000-0000-0000-0000-0000000000c1' where user_id = '00000000-0000-0000-0000-0000000000a1'$$));
select pg_temp.check('it cannot be a person of another household', pg_temp.refused($$update public.space_accounts set person_id = '00000000-0000-0000-0000-0000000000c2' where user_id = '00000000-0000-0000-0000-0000000000a1'$$));
select pg_temp.check('nothing else of the row can be edited along the way', pg_temp.refused($$update public.space_accounts set person_id = null, space_id = '00000000-0000-0000-0000-00000000000b'$$));
select pg_temp.be('authenticated', :sam, 'sam@example.com', :keyA);
select pg_temp.check('nobody says it for someone else''s account, key or not', pg_temp.refused($$update public.space_accounts set person_id = null$$));
select pg_temp.be('anon', null, null, :keyA);
select pg_temp.check('nor does the link alone', pg_temp.refused($$update public.space_accounts set person_id = null$$));

-- Maya on a new device: signed in, no key. Gets A back, key included, and only A.
select pg_temp.be('authenticated', :maya, 'maya@example.com', null);
select pg_temp.check('account reads its saved space and key', (select count(*) = 1 from public.spaces where access_key = :keyA));
select pg_temp.check('account cannot read another household''s space', (select count(*) = 0 from public.spaces where name = 'B'));
select pg_temp.check('account alone still opens no trips (the key does)', (select count(*) = 0 from public.trips));
select pg_temp.check('account cannot rename a space without the key', pg_temp.refused($$update public.spaces set name = 'hacked'$$));

-- Sam: signed in, holds B's key only.
select pg_temp.be('authenticated', :sam, 'sam@example.com', :keyB);
select pg_temp.check('another account sees only its own space', (select count(*) = 1 and bool_and(name = 'B') from public.spaces));
select pg_temp.check('another household cannot see who saved A', (select count(*) = 0 from public.space_accounts));
select pg_temp.check('another household cannot remove A''s account', pg_temp.refused($$delete from public.space_accounts$$));
select pg_temp.be('authenticated', :sam, 'sam@example.com', null);
select pg_temp.check('a signed-in stranger sees no spaces', (select count(*) = 0 from public.spaces));

-- The household (link only, not signed in) sees and can remove its accounts.
select pg_temp.be('anon', null, null, :keyA);
delete from public.people where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.check('removing the person keeps the account, now nobody in particular', (select count(*) = 1 and bool_and(person_id is null) from public.space_accounts));
select pg_temp.check('the household sees its saved accounts', (select count(*) = 1 and bool_and(email = 'maya@example.com') from public.space_accounts));
select pg_temp.check('the link still opens the trip as before', (select count(*) = 1 and bool_and(name = 'Trip A') from public.trips));
select pg_temp.check('and its stops, never another household''s', (select count(*) = 1 and bool_and(place = 'Stop of Trip A') from public.stops));
delete from public.space_accounts;
select pg_temp.check('the household can remove an account', (select count(*) = 0 from public.space_accounts));

-- Removed: Maya's account no longer reads the space.
select pg_temp.be('authenticated', :maya, 'maya@example.com', null);
select pg_temp.check('a removed account no longer reads the space', (select count(*) = 0 from public.spaces));

-- A person removes their own saved space without the key.
select pg_temp.be('authenticated', :maya, 'maya@example.com', :keyA);
insert into public.space_accounts (space_id) values ('00000000-0000-0000-0000-00000000000a');
select pg_temp.be('authenticated', :maya, 'maya@example.com', null);
delete from public.space_accounts;
select pg_temp.check('a person removes their own saved space', (select count(*) = 0 from public.space_accounts));

reset role;
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
