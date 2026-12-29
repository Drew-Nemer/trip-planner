-- "It's fine" (migration quiet_checks): a household can mark a problem as
-- fine and take that back, and another household's key can neither read nor
-- change it.
--
-- Run like accounts.sql. Everything is rolled back at the end.

\set ON_ERROR_STOP 1
\set QUIET 1
\pset format unaligned
\pset tuples_only on
begin;
insert into public.spaces (id, access_key, name) values
  ('00000000-0000-0000-0000-00000000000a', 'key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'A'),
  ('00000000-0000-0000-0000-00000000000b', 'key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'B');
insert into public.trips (id, space_id, name, start_date, end_date) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'Trip A', '2027-01-01', '2027-01-03'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'Trip B', '2027-01-01', '2027-01-03');

create table pg_temp.results (n serial, test text, pass boolean);
grant all on pg_temp.results to anon, authenticated;
grant usage on sequence pg_temp.results_n_seq to anon, authenticated;
create function pg_temp.be(space_key text) returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.headers', json_build_object('x-space-key', space_key)::text, true);
end $$;
create function pg_temp.check(test text, pass boolean) returns void language sql as $$
  insert into pg_temp.results (test, pass) values (test, pass)
$$;
-- True when the change is refused with an error.
create function pg_temp.refused(statement text) returns boolean language plpgsql as $$
begin
  execute statement;
  return false;
exception when others then return true;
end $$;

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

select pg_temp.be(:keyA);
insert into public.quiet_checks (trip_id, space_id, key) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'no-stay:2027-01-02:1');
select pg_temp.check('a household can say a problem is fine', (select count(*) = 1 from public.quiet_checks));
select pg_temp.check('an empty name is refused', pg_temp.refused($$insert into public.quiet_checks (trip_id, space_id, key) values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', '')$$));
select pg_temp.check('a row for another household is refused', pg_temp.refused($$insert into public.quiet_checks (trip_id, space_id, key) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'x')$$));
select pg_temp.check('so is one of their own on another household''s trip', pg_temp.refused($$insert into public.quiet_checks (trip_id, space_id, key) values ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000a', 'x')$$));

select pg_temp.be(:keyB);
select pg_temp.check('another household cannot see it', (select count(*) = 0 from public.quiet_checks));
delete from public.quiet_checks;
update public.quiet_checks set key = 'changed';

select pg_temp.be('');
select pg_temp.check('nobody sees it without a key', (select count(*) = 0 from public.quiet_checks));

select pg_temp.be(:keyA);
select pg_temp.check('and another household could not change or remove it', (select count(*) = 1 from public.quiet_checks where key = 'no-stay:2027-01-02:1'));
delete from public.quiet_checks where key = 'no-stay:2027-01-02:1';
select pg_temp.check('they can take it back themselves', (select count(*) = 0 from public.quiet_checks));

insert into public.quiet_checks (trip_id, space_id, key) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'open-day:2027-01-02:1');
delete from public.trips where id = '00000000-0000-0000-0000-0000000000a1';
reset role;
select pg_temp.check('it goes when its trip goes', (select count(*) = 0 from public.quiet_checks));
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
