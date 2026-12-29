-- What is ticked off on a day of leaving (migration leaving_ticks): one tick
-- is one row, a tick stays with its own trip, and another household's key can
-- neither read, add, change nor delete one.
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
insert into public.packing_items (id, space_id, trip_id, name) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Charger'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'Someone else''s charger');
insert into public.activities (id, space_id, trip_id, day, title) values
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '2027-01-03', 'Train home');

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
-- A tick for household A's trip on its last day, with what is given set.
create function pg_temp.tick(set_columns text, set_values text, space text default 'a', trip text default 'a1') returns text language sql as $$
  select format('insert into public.leaving_ticks (space_id, trip_id, leave_on, %s) values (%L, %L, %L, %s)',
    set_columns, '00000000-0000-0000-0000-00000000000' || space, '00000000-0000-0000-0000-0000000000' || trip, '2027-01-03', set_values)
$$;

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

select pg_temp.be(:keyA);
select pg_temp.check('a place can be ticked', not pg_temp.refused(pg_temp.tick('place', $$'bathroom'$$)));
select pg_temp.check('and a thing', not pg_temp.refused(pg_temp.tick('item_id', $$'00000000-0000-0000-0000-0000000000a3'$$)));
select pg_temp.check('and a step of a journey', not pg_temp.refused(pg_temp.tick('plan_id, step', $$'00000000-0000-0000-0000-0000000000a4', 'on board'$$)));
select pg_temp.check('the same tick twice is refused', pg_temp.refused(pg_temp.tick('place', $$'bathroom'$$)));
select pg_temp.check('a tick for nothing is refused', pg_temp.refused(pg_temp.tick('place', 'null')));
select pg_temp.check('a tick for two things at once is refused', pg_temp.refused(pg_temp.tick('place, item_id', $$'bed', '00000000-0000-0000-0000-0000000000a3'$$)));
select pg_temp.check('a journey without its step is refused', pg_temp.refused(pg_temp.tick('plan_id', $$'00000000-0000-0000-0000-0000000000a4'$$)));
select pg_temp.check('a step without its journey is refused', pg_temp.refused(pg_temp.tick('place, step', $$'bed', 'on board'$$)));
select pg_temp.check('another household''s thing cannot be ticked', pg_temp.refused(pg_temp.tick('item_id', $$'00000000-0000-0000-0000-0000000000b3'$$)));
select pg_temp.check('or another household''s trip', pg_temp.refused(pg_temp.tick('place', $$'bed'$$, 'a', 'b1')));
select pg_temp.check('or a tick be written into another household', pg_temp.refused(pg_temp.tick('place', $$'bed'$$, 'b', 'b1')));
select pg_temp.check('three ticks are there', (select count(*) = 3 from public.leaving_ticks));

select pg_temp.be(:keyB);
select pg_temp.check('another household cannot see them', (select count(*) = 0 from public.leaving_ticks));
with changed as (update public.leaving_ticks set place = 'bed' where place is not null returning 1)
  insert into pg_temp.results (test, pass) select 'or change one', count(*) = 0 from changed;
with gone as (delete from public.leaving_ticks returning 1)
  insert into pg_temp.results (test, pass) select 'or delete one', count(*) = 0 from gone;
select pg_temp.check('or add one to a trip that is not theirs', pg_temp.refused(pg_temp.tick('place', $$'bed'$$)));

select pg_temp.be('no-such-key');
select pg_temp.check('nobody sees them without a key', (select count(*) = 0 from public.leaving_ticks));

reset role;
select pg_temp.check('all three are as they were', (select count(*) = 3 and count(*) filter (where place = 'bathroom') = 1 from public.leaving_ticks));
delete from public.packing_items where name = 'Charger';
select pg_temp.check('a deleted thing takes its tick along', (select count(*) = 2 from public.leaving_ticks));
delete from public.trips where name = 'Trip A';
select pg_temp.check('and a deleted trip all of them', (select count(*) = 0 from public.leaving_ticks));
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
