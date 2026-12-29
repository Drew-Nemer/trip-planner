-- A bag inside a bag (migration bag_in_a_bag): it can only be in a bag that is
-- on the same trip, it stays on the trip when the outer bag leaves, and
-- another household's key can neither see nor change it.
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
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', 'Next trip', '2027-02-01', '2027-02-03'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'Trip B', '2027-01-01', '2027-01-03');
insert into public.bags (id, space_id, name, kind) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a', 'Suitcase', 'suitcase'),
  ('00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a', 'Liquids', 'zip_bag'),
  ('00000000-0000-0000-0000-0000000000c3', '00000000-0000-0000-0000-00000000000a', 'At home', 'cube'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000b', 'Their suitcase', 'suitcase');
insert into public.trip_bags (trip_id, bag_id, space_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000b');
insert into public.packing_items (id, space_id, trip_id, name, category, bag_id, bag) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Sunscreen', 'toiletries', '00000000-0000-0000-0000-0000000000c2', 'Liquids');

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
select pg_temp.check('a bag starts out on its own', (select bool_and(inside is null) from public.trip_bags));
update public.trip_bags set inside = '00000000-0000-0000-0000-0000000000c1'
  where trip_id = '00000000-0000-0000-0000-0000000000a1' and bag_id = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.check('a zip bag goes in the suitcase', (select count(*) = 1 from public.trip_bags where inside = '00000000-0000-0000-0000-0000000000c1'));
select pg_temp.check('and is on its own on another trip', (select inside is null from public.trip_bags where trip_id = '00000000-0000-0000-0000-0000000000a2'));
select pg_temp.check('a bag cannot be in itself', pg_temp.refused($$update public.trip_bags set inside = bag_id where bag_id = '00000000-0000-0000-0000-0000000000c1'$$));
select pg_temp.check('nor in a bag that is not on the trip', pg_temp.refused($$update public.trip_bags set inside = '00000000-0000-0000-0000-0000000000c1' where trip_id = '00000000-0000-0000-0000-0000000000a2'$$));
select pg_temp.check('nor in another household''s bag', pg_temp.refused($$update public.trip_bags set inside = '00000000-0000-0000-0000-0000000000d1' where trip_id = '00000000-0000-0000-0000-0000000000a1' and bag_id = '00000000-0000-0000-0000-0000000000c2'$$));

select pg_temp.be(:keyB);
select pg_temp.check('another household only sees its own bags', (select count(*) = 1 from public.trip_bags));
update public.trip_bags set inside = null;

select pg_temp.be('');
select pg_temp.check('nobody sees any without a key', (select count(*) = 0 from public.trip_bags));

select pg_temp.be(:keyA);
select pg_temp.check('and another household could not take it out', (select count(*) = 1 from public.trip_bags where inside is not null));
delete from public.trip_bags
  where trip_id = '00000000-0000-0000-0000-0000000000a1' and bag_id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.check('when the suitcase leaves the trip, the zip bag stays on it by itself', (select inside is null from public.trip_bags where trip_id = '00000000-0000-0000-0000-0000000000a1' and bag_id = '00000000-0000-0000-0000-0000000000c2'));

insert into public.trip_bags (trip_id, bag_id, space_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-00000000000a');
update public.trip_bags set inside = '00000000-0000-0000-0000-0000000000c1'
  where trip_id = '00000000-0000-0000-0000-0000000000a1' and bag_id = '00000000-0000-0000-0000-0000000000c2';
delete from public.bags where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.check('the same when the suitcase is deleted for good', (select inside is null from public.trip_bags where trip_id = '00000000-0000-0000-0000-0000000000a1' and bag_id = '00000000-0000-0000-0000-0000000000c2'));
select pg_temp.check('and what is in the zip bag stays in it', (select bag_id = '00000000-0000-0000-0000-0000000000c2' from public.packing_items where id = '00000000-0000-0000-0000-0000000000e1'));
delete from public.trips where id = '00000000-0000-0000-0000-0000000000a1';
select pg_temp.check('a trip with a bag in a bag can be deleted', (select count(*) = 0 from public.trip_bags where trip_id = '00000000-0000-0000-0000-0000000000a1'));
reset role;
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
