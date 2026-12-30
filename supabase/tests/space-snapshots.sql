-- Copies of a household (migration 20261228160000_space_snapshots). Proves that a
-- copy holds one household and nothing else, never the key, that restoring
-- one makes a new household and cannot touch an existing one, and that a
-- copy from an older or newer shape of the database still restores.
--
-- It is also the guard for new tables: the first check lists the tables a
-- copy holds. A new household table changes that list and fails the check,
-- until it is added here (it belongs in a copy) or to the short list in
-- private.backup_tables() (it must stay out).
--
-- Run against a scratch database that has every migration applied and the
-- Supabase roles (anon, authenticated) and auth schema in place:
--   psql -d <scratch database> -f supabase/tests/space-snapshots.sql
-- Everything happens inside one transaction that is rolled back at the end.
-- The last line reads "TOTAL n of n passed".

\set ON_ERROR_STOP 1
\set QUIET 1
\pset format unaligned
\pset tuples_only on
begin;

\set a '''00000000-0000-0000-0000-00000000000a'''
\set b '''00000000-0000-0000-0000-00000000000b'''
\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
\set keyC '''key-c-cccccccccccccccccccccccccccccccc'''
\set keyD '''key-d-dddddddddddddddddddddddddddddddd'''
\set keyE '''key-e-eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'''
\set keyF '''key-f-ffffffffffffffffffffffffffffffff'''

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000a1', 'maya@example.com');
insert into public.spaces (id, access_key, name, sitter_notes) values
  (:a, :keyA, 'A', 'Key is under the mat'),
  (:b, :keyB, 'B', null);
insert into public.space_accounts (space_id, user_id, email) values
  (:a, '00000000-0000-0000-0000-0000000000a1', 'maya@example.com');

-- Household A, with something in every table and every kind of link.
insert into public.people (id, space_id, name, avatar) values
  ('00000000-0000-0000-0000-0000000000b1', :a, 'Maya', '{"hair": {"style": "long", "color": "#553311"}}'),
  ('00000000-0000-0000-0000-0000000000b2', :a, 'Sam', null);
insert into public.trips (id, space_id, name, start_date, end_date) values
  ('00000000-0000-0000-0000-0000000000c1', :a, 'Trip A', '2027-01-01', '2027-01-03');
insert into public.stops (space_id, trip_id, place, arrive_on) values
  (:a, '00000000-0000-0000-0000-0000000000c1', 'Stowe', '2027-01-01');
insert into public.activities (id, space_id, trip_id, title, day, start_time, entry_ready) values
  ('00000000-0000-0000-0000-0000000000d1', :a, '00000000-0000-0000-0000-0000000000c1', 'Dinner', '2027-01-01', '19:00', true);
insert into public.packing_items (id, space_id, trip_id, name, person_id, quantity) values
  ('00000000-0000-0000-0000-0000000000e1', :a, '00000000-0000-0000-0000-0000000000c1', 'Red dress', '00000000-0000-0000-0000-0000000000b1', 1),
  ('00000000-0000-0000-0000-0000000000e2', :a, '00000000-0000-0000-0000-0000000000c1', 'Socks', null, 3);
insert into public.todos (space_id, trip_id, title, person_id) values
  (:a, '00000000-0000-0000-0000-0000000000c1', 'Book the sitter', '00000000-0000-0000-0000-0000000000b2');
insert into public.outfits (id, space_id, trip_id, name, person_id) values
  ('00000000-0000-0000-0000-0000000000f1', :a, '00000000-0000-0000-0000-0000000000c1', 'Dinner look', '00000000-0000-0000-0000-0000000000b1');
insert into public.outfit_items (outfit_id, packing_item_id, space_id) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000e1', :a);
insert into public.outfit_activities (outfit_id, activity_id, space_id) values
  ('00000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-0000000000d1', :a);
insert into public.travel_legs (space_id, origin, destination, minutes, meters) values
  (:a, 'Stowe', 'Dinner place', 12, 9000);
insert into public.pets (id, space_id, name, kind) values
  ('00000000-0000-0000-0000-000000000101', :a, 'Miso', 'cat');
insert into public.pet_items (id, space_id, pet_id, name, list) values
  ('00000000-0000-0000-0000-000000000111', :a, '00000000-0000-0000-0000-000000000101', 'Wet food', 'sitter');
insert into public.trip_pets (trip_id, pet_id, space_id, care) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000101', :a, 'sitter');
insert into public.trip_pet_checks (trip_id, pet_item_id, space_id) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000111', :a);

insert into public.bags (id, space_id, person_id, name, kind) values
  ('00000000-0000-0000-0000-000000000121', :a, '00000000-0000-0000-0000-0000000000b1', 'Green carry-on', 'carry-on'),
  ('00000000-0000-0000-0000-000000000122', :a, '00000000-0000-0000-0000-0000000000b1', 'Wash bag', 'toiletry');
-- The wash bag lies in the carry-on.
insert into public.trip_bags (trip_id, bag_id, space_id, inside) values
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000122', :a, null),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000121', :a, null);
update public.trip_bags set inside = '00000000-0000-0000-0000-000000000121' where bag_id = '00000000-0000-0000-0000-000000000122';
update public.packing_items set bag_id = '00000000-0000-0000-0000-000000000121' where name = 'Socks' and space_id = :a;
insert into public.quiet_checks (trip_id, space_id, key) values
  ('00000000-0000-0000-0000-0000000000c1', :a, 'clash:2027-01-01:00000000-0000-0000-0000-0000000000d1');
insert into public.deleted_plans (id, space_id, trip_id, plan, outfits) values
  ('00000000-0000-0000-0000-0000000000d2', :a, '00000000-0000-0000-0000-0000000000c1',
   '{"id": "00000000-0000-0000-0000-0000000000d2", "title": "Slow brunch", "day": "2027-01-02"}', '{00000000-0000-0000-0000-0000000000f1}');

-- Household B, which must never show up in A's copy or be changed by a restore.
insert into public.people (space_id, name) values (:b, 'Priya');
insert into public.trips (id, space_id, name, start_date, end_date) values
  ('00000000-0000-0000-0000-0000000000c2', :b, 'Trip B', '2027-02-01', '2027-02-03');
insert into public.packing_items (space_id, trip_id, name) values
  (:b, '00000000-0000-0000-0000-0000000000c2', 'Blue coat');

create table pg_temp.results (n serial, test text, pass boolean);
grant all on pg_temp.results to anon, authenticated;
grant usage on sequence pg_temp.results_n_seq to anon, authenticated;
-- Copies are kept here between steps, readable whichever household is acting.
create table pg_temp.kept (name text primary key, copy jsonb);
grant all on pg_temp.kept to anon, authenticated;

create function pg_temp.be(role_name text, space_key text) returns void language plpgsql as $$
begin
  perform set_config('role', role_name, true);
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.headers', case when space_key is null then '{}' else json_build_object('x-space-key', space_key)::text end, true);
end $$;
create function pg_temp.check(test text, pass boolean) returns void language sql as $$
  insert into pg_temp.results (test, pass) values (test, coalesce(pass, false))
$$;
-- True when the statement is refused with an error. Whatever it did is undone.
create function pg_temp.refused(statement text) returns boolean language plpgsql as $$
begin
  execute statement;
  return false;
exception when others then return true;
end $$;
-- What the app does before a restore: a new id for every row.
create function pg_temp.with_new_ids(copy jsonb) returns jsonb language plpgsql as $$
declare
  body text := (copy -> 'tables')::text;
  old_id text;
begin
  for old_id in
    select distinct r.value ->> 'id'
    from jsonb_each(copy -> 'tables') t, jsonb_array_elements(t.value) r
    where r.value ? 'id'
  loop
    body := replace(body, old_id, gen_random_uuid()::text);
  end loop;
  return jsonb_set(copy, '{tables}', body::jsonb);
end $$;
-- A household's contents with ids left out: names, and who is linked to what.
create function pg_temp.shape() returns jsonb language sql as $$
  select jsonb_build_object(
    'space', (select jsonb_build_object('name', name, 'sitter_notes', sitter_notes) from public.spaces),
    'people', (select jsonb_agg(jsonb_build_array(name, avatar) order by name) from public.people),
    'trips', (select jsonb_agg(jsonb_build_array(name, start_date, end_date) order by name) from public.trips),
    'stops', (select jsonb_agg(jsonb_build_array(t.name, s.place, s.arrive_on) order by s.place) from public.stops s join public.trips t on t.id = s.trip_id),
    'activities', (select jsonb_agg(jsonb_build_array(t.name, x.title, x.day, x.start_time, x.entry_ready) order by x.title) from public.activities x join public.trips t on t.id = x.trip_id),
    'packing', (select jsonb_agg(jsonb_build_array(i.name, i.quantity, p.name) order by i.name) from public.packing_items i left join public.people p on p.id = i.person_id),
    'todos', (select jsonb_agg(jsonb_build_array(d.title, p.name) order by d.title) from public.todos d left join public.people p on p.id = d.person_id),
    'outfits', (select jsonb_agg(jsonb_build_array(o.name, p.name) order by o.name) from public.outfits o left join public.people p on p.id = o.person_id),
    'outfit_items', (select jsonb_agg(jsonb_build_array(o.name, i.name) order by o.name, i.name) from public.outfit_items oi join public.outfits o on o.id = oi.outfit_id join public.packing_items i on i.id = oi.packing_item_id),
    'outfit_activities', (select jsonb_agg(jsonb_build_array(o.name, x.title) order by o.name, x.title) from public.outfit_activities oa join public.outfits o on o.id = oa.outfit_id join public.activities x on x.id = oa.activity_id),
    'bags', (select jsonb_agg(jsonb_build_array(b.name, p.name) order by b.name) from public.bags b left join public.people p on p.id = b.person_id),
    'trip_bags', (select jsonb_agg(jsonb_build_array(t.name, b.name, o.name) order by b.name) from public.trip_bags tb join public.trips t on t.id = tb.trip_id join public.bags b on b.id = tb.bag_id left join public.bags o on o.id = tb.inside),
    'in_bags', (select jsonb_agg(jsonb_build_array(i.name, b.name) order by i.name) from public.packing_items i join public.bags b on b.id = i.bag_id),
    -- The plan a quiet check names still is the plan it was about.
    'quiet_checks', (select jsonb_agg(jsonb_build_array(t.name, x.title)) from public.quiet_checks q join public.trips t on t.id = q.trip_id join public.activities x on q.key like '%' || x.id || '%'),
    -- What a deleted plan needs to come back still names itself and its look.
    'deleted_plans', (select jsonb_agg(jsonb_build_array(t.name, d.plan ->> 'title', d.plan ->> 'id' = d.id::text, o.name)) from public.deleted_plans d join public.trips t on t.id = d.trip_id join public.outfits o on o.id = any (d.outfits)),
    'travel_legs', (select jsonb_agg(jsonb_build_array(origin, destination, minutes) order by origin) from public.travel_legs),
    'pets', (select jsonb_agg(jsonb_build_array(name, kind) order by name) from public.pets),
    'pet_items', (select jsonb_agg(jsonb_build_array(p.name, i.name, i.list) order by i.name) from public.pet_items i join public.pets p on p.id = i.pet_id),
    'trip_pets', (select jsonb_agg(jsonb_build_array(t.name, p.name, tp.care) order by p.name) from public.trip_pets tp join public.trips t on t.id = tp.trip_id join public.pets p on p.id = tp.pet_id),
    'trip_pet_checks', (select jsonb_agg(jsonb_build_array(t.name, i.name) order by i.name) from public.trip_pet_checks c join public.trips t on t.id = c.trip_id join public.pet_items i on i.id = c.pet_item_id)
  )
$$;

-- What a copy holds.
select pg_temp.be('anon', :keyA);
select pg_temp.check('a copy holds exactly these tables (a new table? see the top of this file)', (
  select array_agg(t order by t) = array[
    'activities', 'bags', 'deleted_plans', 'outfit_activities', 'outfit_items',
    'outfits', 'packing_items', 'people', 'pet_items', 'pets', 'quiet_checks', 'stops',
    'todos', 'travel_legs', 'trip_bags', 'trip_pet_checks', 'trip_pets',
    'trips'
  ] from private.backup_tables() t));
insert into pg_temp.kept values ('a', public.export_space());
insert into pg_temp.kept values ('a shape', pg_temp.shape());
select pg_temp.check('a copy says what it is', (select copy ->> 'format' = 'tripkit-household' and (copy ->> 'version')::int = 1 from pg_temp.kept where name = 'a'));
select pg_temp.check('a copy names the household and its notes', (select copy -> 'space' ->> 'name' = 'A' and copy -> 'space' ->> 'sitter_notes' = 'Key is under the mat' from pg_temp.kept where name = 'a'));
select pg_temp.check('a copy never holds the key', (select copy::text not like '%key-a-%' and not (copy -> 'space') ? 'access_key' from pg_temp.kept where name = 'a'));
select pg_temp.check('a copy holds no account or email', (select copy::text not like '%maya@example.com%' and not (copy -> 'tables') ? 'space_accounts' from pg_temp.kept where name = 'a'));
select pg_temp.check('a copy holds every row of the household', (select
  jsonb_array_length(copy -> 'tables' -> 'people') = 2
  and jsonb_array_length(copy -> 'tables' -> 'packing_items') = 2
  and jsonb_array_length(copy -> 'tables' -> 'outfit_items') = 1
  and jsonb_array_length(copy -> 'tables' -> 'trip_pet_checks') = 1
  from pg_temp.kept where name = 'a'));
select pg_temp.check('a copy holds nothing of another household', (select copy::text not like '%Trip B%' and copy::text not like '%Blue coat%' and copy::text not like '%Priya%' from pg_temp.kept where name = 'a'));
select pg_temp.check('two copies of an unchanged household are equal', (select copy - 'exported_at' = public.export_space() - 'exported_at' from pg_temp.kept where name = 'a'));

select pg_temp.be('anon', null);
select pg_temp.check('no key, no copy', pg_temp.refused('select public.export_space()'));
select pg_temp.be('anon', 'key-nobody-has-0000000000000000000000');
select pg_temp.check('a wrong key, no copy', pg_temp.refused('select public.export_space()'));

-- Copies the app keeps by itself.
select pg_temp.be('anon', :keyA);
select pg_temp.check('the first copy of the day is kept', public.take_snapshot() is not null);
select pg_temp.check('a second one the same day is not', public.take_snapshot() is null);
select pg_temp.check('a copy is not kept when nothing changed', public.take_snapshot('before a test') is null);
insert into public.todos (space_id, trip_id, title) values (:a, '00000000-0000-0000-0000-0000000000c1', 'Water the plants');
select pg_temp.check('a copy is kept when something changed', public.take_snapshot('before a test') is not null);
select pg_temp.check('the household sees its kept copies', (select count(*) = 2 from public.space_snapshots));
select pg_temp.check('a kept copy does not hold the kept copies', (select bool_and(not (data -> 'tables') ? 'space_snapshots') from public.space_snapshots));
delete from public.todos where title = 'Water the plants';
select pg_temp.be('anon', :keyB);
select pg_temp.check('another household sees none of them', (select count(*) = 0 from public.space_snapshots));
select pg_temp.check('another household cannot file a copy under this one', pg_temp.refused($$insert into public.space_snapshots (space_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}')$$));
select pg_temp.be('anon', null);
select pg_temp.check('no key keeps no copy', public.take_snapshot() is null);

reset role;
insert into public.space_snapshots (space_id, taken_at, data)
select :a, now() - make_interval(days => n), jsonb_build_object('old', n) from generate_series(1, 40) n;
select pg_temp.be('anon', :keyA);
insert into public.todos (space_id, trip_id, title) values (:a, '00000000-0000-0000-0000-0000000000c1', 'One more thing');
-- A statement does not see what a function it calls has just changed, so
-- the call and the look at its effect are separate statements.
select pg_temp.check('a copy is kept when 42 are already there', public.take_snapshot('before a test') is not null);
select pg_temp.check('copies older than 30 days are gone, and no others', (select count(*) = 33 and max((data ->> 'old')::int) = 30 from public.space_snapshots));
reset role;
insert into public.space_snapshots (space_id, taken_at, data)
select :a, now() - make_interval(hours => n), jsonb_build_object('old', n) from generate_series(1, 60) n;
select pg_temp.be('anon', :keyA);
delete from public.todos where title = 'One more thing';
select pg_temp.check('a copy is kept when 93 are already there', public.take_snapshot('before a test') is not null);
select pg_temp.check('there are never more than 60', (select count(*) = 60 from public.space_snapshots));
select pg_temp.check('and the newest is one of them', (select count(*) = 1 from public.space_snapshots where reason = 'before a test' and taken_at = (select max(taken_at) from public.space_snapshots)));

-- One deleted trip comes back to the household that is still there.
create function pg_temp.the_trip(copy jsonb) returns jsonb language sql as $$
  select jsonb_object_agg(k, copy -> 'tables' -> k) from unnest(array[
    'trips', 'stops', 'activities', 'packing_items', 'todos', 'outfits',
    'outfit_items', 'outfit_activities', 'trip_pets', 'trip_pet_checks',
    'trip_bags', 'quiet_checks', 'deleted_plans']) k
$$;
select pg_temp.check('rows still in use cannot be added a second time', pg_temp.refused($$select public.add_from_copy(pg_temp.the_trip(copy)) from pg_temp.kept where name = 'a'$$));
select pg_temp.check('a trip that is still there cannot come back a second time', pg_temp.refused($$select public.add_from_copy(jsonb_build_object('trips', copy -> 'tables' -> 'trips')) from pg_temp.kept where name = 'a'$$));
-- Household B gets hold of A's copy. With A's ids it is refused, because they
-- are taken; with new ones it lands in B, and A never notices.
select pg_temp.be('anon', :keyB);
select pg_temp.check('ids taken by another household are refused', pg_temp.refused($$select public.add_from_copy((copy -> 'tables') - 'travel_legs') from pg_temp.kept where name = 'a'$$));
select pg_temp.check('with new ids the rows go to whoever adds them', (select public.add_from_copy(pg_temp.with_new_ids(copy) -> 'tables') -> 'rows' ->> 'trips' = '1' from pg_temp.kept where name = 'a'));
select pg_temp.check('which is the household whose key was sent', (select count(*) = 1 from public.trips where name = 'Trip A' and space_id = '00000000-0000-0000-0000-00000000000b'));
delete from public.trips where name = 'Trip A';
delete from public.people where name in ('Maya', 'Sam');
delete from public.bags;
delete from public.pets;
delete from public.travel_legs;
select pg_temp.be('anon', :keyA);
select pg_temp.check('and the household the copy is of is untouched by that', (select copy - 'exported_at' = public.export_space() - 'exported_at' from pg_temp.kept where name = 'a'));
delete from public.trips where id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.check('a deleted trip is gone with everything in it', (select count(*) = 0 from public.trips) and (select count(*) = 0 from public.packing_items) and (select count(*) = 2 from public.people));
select pg_temp.be('anon', :keyB);
select pg_temp.check('a household cannot add rows to things of another', pg_temp.refused($$select public.add_from_copy(jsonb_build_object('stops', copy -> 'tables' -> 'stops')) from pg_temp.kept where name = 'a'$$));
select pg_temp.be('anon', null);
select pg_temp.check('nothing is added without a key', pg_temp.refused($$select public.add_from_copy(pg_temp.the_trip(copy)) from pg_temp.kept where name = 'a'$$));
select pg_temp.be('anon', :keyA);
select pg_temp.check('half a trip is refused and leaves nothing behind', pg_temp.refused($$select public.add_from_copy(jsonb_set(pg_temp.the_trip(copy), '{trip_pets,0,pet_id}', '"00000000-0000-0000-0000-000000000999"')) from pg_temp.kept where name = 'a'$$) and (select count(*) = 0 from public.trips));
select pg_temp.check('the trip is added from the copy', (select public.add_from_copy(pg_temp.the_trip(copy)) -> 'rows' ->> 'packing_items' = '2' from pg_temp.kept where name = 'a'));
select pg_temp.check('and the household is as it was', (select copy - 'exported_at' = public.export_space() - 'exported_at' from pg_temp.kept where name = 'a'));

-- Restoring a copy makes a new household.
select pg_temp.be('anon', :keyC);
select pg_temp.check('a restore reports the rows it put back', (
  select r -> 'rows' ->> 'packing_items' = '2' and r -> 'rows' ->> 'people' = '2' and r -> 'rows' ->> 'trip_pet_checks' = '1' and r -> 'skipped' = '[]'
  from (select public.restore_space(pg_temp.with_new_ids(copy)) r from pg_temp.kept where name = 'a') x));
select pg_temp.check('the new household holds the same things, linked the same way', (select pg_temp.shape() = copy from pg_temp.kept where name = 'a shape'));
select pg_temp.check('the new household has its own id and no saved accounts', (select id <> '00000000-0000-0000-0000-00000000000a' from public.spaces) and (select count(*) = 0 from public.space_accounts));
select pg_temp.be('anon', :keyA);
select pg_temp.check('the household the copy came from is untouched', (select copy - 'exported_at' = public.export_space() - 'exported_at' from pg_temp.kept where name = 'a'));

-- A restore cannot touch a household that exists.
select pg_temp.check('a copy cannot be restored into an existing household', pg_temp.refused($$select public.restore_space(pg_temp.with_new_ids(copy)) from pg_temp.kept where name = 'a'$$));
select pg_temp.be('anon', null);
select pg_temp.check('a copy cannot be restored without a key', pg_temp.refused($$select public.restore_space(pg_temp.with_new_ids(copy)) from pg_temp.kept where name = 'a'$$));
select pg_temp.be('anon', :keyD);
select pg_temp.check('a copy whose ids are already in use is refused', pg_temp.refused($$select public.restore_space(copy) from pg_temp.kept where name = 'a'$$));
select pg_temp.check('and leaves nothing behind', (select count(*) = 0 from public.spaces) and (select count(*) = 0 from public.people));
select pg_temp.check('something that is not a copy is refused', pg_temp.refused($$select public.restore_space('{"format": "something else", "space": {}, "tables": {}}')$$) and pg_temp.refused($$select public.restore_space('[]')$$));
select pg_temp.check('a copy from a newer version is refused', pg_temp.refused($$select public.restore_space(jsonb_set(copy, '{version}', '2')) from pg_temp.kept where name = 'a'$$));

-- A copy that claims its rows belong to household B still lands in the new one.
select pg_temp.be('anon', :keyB);
insert into pg_temp.kept values ('b', public.export_space());
select pg_temp.be('anon', :keyE);
select pg_temp.check('a copy whose rows name another household restores', (
  select public.restore_space(pg_temp.with_new_ids(
    replace(copy::text, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')::jsonb
  )) is not null from pg_temp.kept where name = 'a'));
select pg_temp.check('its rows are filed under the new household', (select count(*) = 2 from public.people) and (select count(*) = 2 from public.packing_items));
select pg_temp.be('anon', :keyB);
select pg_temp.check('and the household they named is untouched', (select copy - 'exported_at' = public.export_space() - 'exported_at' from pg_temp.kept where name = 'b'));

-- A copy from a different shape of the database.
select pg_temp.be('anon', :keyF);
select pg_temp.check('a copy with a table and a column the app no longer has still restores', (
  select r -> 'skipped' = '["old_table"]'
  from (
    select public.restore_space(pg_temp.with_new_ids(
      jsonb_set(
        jsonb_set(copy, '{tables,old_table}', '[{"id": "00000000-0000-0000-0000-000000000999"}]'),
        '{tables,pets}',
        (select jsonb_agg(p || '{"old_column": "x"}') from jsonb_array_elements(copy -> 'tables' -> 'pets') p)
      ) #- '{tables,activities,0,entry_ready}'
    )) r from pg_temp.kept where name = 'a'
  ) x));
select pg_temp.check('a column the copy lacks takes its default', (select count(*) = 1 and bool_and(entry_ready = false) from public.activities));
select pg_temp.check('and the rest is all there', (select count(*) = 1 from public.pets) and (select count(*) = 2 from public.packing_items));

reset role;
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
