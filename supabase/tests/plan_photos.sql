-- Rules for photos on plans (migration 20261229110000_plan_photos). Proves
-- that another household's link can't read, replace or delete a photo, that
-- the limits hold, that one from an email never replaces one that was added,
-- and that photos come back with a plan or a whole trip that was deleted
-- (20261229151000_photos_wait_with_trip).
--
-- Run against a scratch database that has every migration applied and the
-- Supabase roles (anon, authenticated) in place:
--   psql -d <scratch database> -f supabase/tests/plan_photos.sql
-- Everything happens inside one transaction that is rolled back at the end.
-- The last line reads "TOTAL n of n passed".

\set ON_ERROR_STOP 1
\set QUIET 1
\pset format unaligned
\pset tuples_only on
begin;
insert into public.spaces (id, access_key, name) values
  ('00000000-0000-0000-0000-00000000000a', 'key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'A'),
  ('00000000-0000-0000-0000-00000000000b', 'key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'B');
insert into public.trips (id, space_id, name, start_date, end_date) values
  ('00000000-0000-0000-0001-00000000000a', '00000000-0000-0000-0000-00000000000a', 'Trip A', '2027-01-01', '2027-01-03'),
  ('00000000-0000-0000-0001-00000000000b', '00000000-0000-0000-0000-00000000000b', 'Trip B', '2027-01-01', '2027-01-03');
insert into public.activities (id, space_id, trip_id, title, day) values
  ('00000000-0000-0000-0002-00000000000a', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', 'Dinner', '2027-01-02'),
  ('00000000-0000-0000-0002-00000000000c', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', 'Skiing', '2027-01-02'),
  ('00000000-0000-0000-0002-00000000000b', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0001-00000000000b', 'Lunch', '2027-01-02');

create table pg_temp.results (n serial, test text, pass boolean);
grant all on pg_temp.results to anon, authenticated;
grant usage on sequence pg_temp.results_n_seq to anon, authenticated;

create function pg_temp.be(space_key text) returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.headers', case when space_key is null then '{}' else json_build_object('x-space-key', space_key)::text end, true);
end $$;
-- True when the statement is refused outright or changes nothing.
create function pg_temp.refused(statement text) returns boolean language plpgsql as $$
declare changed bigint;
begin
  execute statement;
  get diagnostics changed = row_count;
  return changed = 0;
exception when insufficient_privilege or check_violation or not_null_violation or foreign_key_violation then return true;
end $$;
-- What a refused statement says.
create function pg_temp.says(statement text) returns text language plpgsql as $$
begin
  execute statement;
  return null;
exception when others then return sqlerrm;
end $$;
create function pg_temp.check(test text, pass boolean) returns void language sql as $$
  insert into pg_temp.results (test, pass) values (test, coalesce(pass, false))
$$;
-- Adds, or replaces, the way the app does.
create function pg_temp.put(plan text, space text, bytes bytea, kind text, who text default 'added') returns void language sql as $$
  insert into public.plan_photos (activity_id, space_id, trip_id, picture, type, source, left_at)
  values (('00000000-0000-0000-0002-00000000000' || plan)::uuid, ('00000000-0000-0000-0000-00000000000' || space)::uuid,
          ('00000000-0000-0000-0001-00000000000' || space)::uuid, bytes, kind, who, null)
  on conflict (activity_id, space_id, kind) do update
    set picture = excluded.picture, type = excluded.type, source = excluded.source, left_at = null
$$;

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

-- The household itself.
select pg_temp.be(:keyA);
select pg_temp.put('a', 'a', '\x01', 'image/jpeg');
select pg_temp.check('the household adds a photo', (select count(*) = 1 from public.plan_photos where left_at is null));
select pg_temp.put('a', 'a', '\x02', 'image/webp');
select pg_temp.check('and replaces it', (select picture = '\x02' and type = 'image/webp' from public.plan_photos));
select pg_temp.check('not for a plan that does not exist', pg_temp.refused($$select pg_temp.put('f', 'a', '\x01', 'image/jpeg')$$));
select pg_temp.check('not for another household''s plan', pg_temp.refused($$select pg_temp.put('b', 'a', '\x01', 'image/jpeg')$$));

-- A ticket beside the photo.
insert into public.plan_photos (activity_id, space_id, trip_id, kind, picture, type) values
  ('00000000-0000-0000-0002-00000000000a', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', 'ticket', '\x07', 'image/png');
select pg_temp.check('a plan keeps a ticket beside its photo', (select count(*) = 2 and count(*) filter (where kind = 'photo' and picture = '\x02') = 1 from public.plan_photos));
select pg_temp.check('and nothing else', pg_temp.refused($$update public.plan_photos set kind = 'menu' where kind = 'ticket'$$));
delete from public.plan_photos where kind = 'ticket';

-- What a picture may be.
select pg_temp.check('300 KB fits', not pg_temp.refused($$select pg_temp.put('c', 'a', decode(repeat('00', 307200), 'hex'), 'image/jpeg')$$));
select pg_temp.check('a byte more does not', pg_temp.refused($$select pg_temp.put('c', 'a', decode(repeat('00', 307201), 'hex'), 'image/jpeg')$$));
select pg_temp.check('an empty one does not', pg_temp.refused($$select pg_temp.put('c', 'a', '', 'image/jpeg')$$));
select pg_temp.check('a drawing with code in it (svg) does not', pg_temp.refused($$select pg_temp.put('c', 'a', '\x01', 'image/svg+xml')$$));

-- Another household, and nobody.
select pg_temp.be(:keyB);
select pg_temp.check('another household sees none of them', (select count(*) = 0 from public.plan_photos));
select pg_temp.check('cannot replace one', pg_temp.refused($$update public.plan_photos set picture = '\x09'$$));
select pg_temp.check('cannot take one off', pg_temp.refused($$update public.plan_photos set left_at = now()$$));
select pg_temp.check('cannot delete one', pg_temp.refused($$delete from public.plan_photos$$));
select pg_temp.check('cannot add one in that household''s name', pg_temp.refused($$select pg_temp.put('a', 'a', '\x09', 'image/jpeg')$$));
select pg_temp.check('cannot add its own to that household''s plan', pg_temp.refused($$select pg_temp.put('a', 'b', '\x09', 'image/jpeg')$$));
select pg_temp.be(null);
select pg_temp.check('without a link there is nothing', (select count(*) = 0 from public.plan_photos));
select pg_temp.check('and nothing can be added', pg_temp.refused($$select pg_temp.put('a', 'a', '\x09', 'image/jpeg')$$));
reset role;
select pg_temp.check('after all that it is untouched', (select picture = '\x02' and left_at is null from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000a'));

-- One from an email.
select pg_temp.be(:keyA);
select pg_temp.put('a', 'a', '\x03', 'image/png', 'email');
select pg_temp.check('one from an email does not replace one that was added', (select picture = '\x02' and source = 'added' from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000a'));
delete from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000c';
select pg_temp.put('c', 'a', '\x03', 'image/png', 'email');
select pg_temp.check('it fills an empty spot', (select picture = '\x03' and source = 'email' from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000c'));
select pg_temp.put('c', 'a', '\x04', 'image/png');
select pg_temp.check('and one that was added replaces it', (select picture = '\x04' and source = 'added' from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000c'));

-- Deleting a plan and putting it back.
create table pg_temp.gone as select * from public.activities where id = '00000000-0000-0000-0002-00000000000a';
delete from public.activities where id = '00000000-0000-0000-0002-00000000000a';
select pg_temp.check('a deleted plan''s photo no longer shows', (select left_at is not null from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000a'));
insert into public.activities select * from pg_temp.gone;
select pg_temp.check('it comes back with the plan', (select left_at is null and picture = '\x02' from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000a'));

-- The limit, with 199 more set aside today and two days ago.
reset role;
insert into public.activities (id, space_id, trip_id, title, day)
  select ('00000000-0000-0000-0003-' || lpad(n::text, 12, '0'))::uuid, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', 'Plan', '2027-01-02' from generate_series(1, 200) n;
insert into public.plan_photos (activity_id, space_id, trip_id, picture, type)
  select ('00000000-0000-0000-0003-' || lpad(n::text, 12, '0'))::uuid, '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', '\x01', 'image/jpeg' from generate_series(1, 198) n;
select pg_temp.be(:keyA);
select pg_temp.check('there are 200', (select count(*) = 200 from public.plan_photos));
select pg_temp.check('the next is refused in plain words', pg_temp.says($$insert into public.plan_photos (activity_id, space_id, trip_id, picture, type) values ('00000000-0000-0000-0003-000000000199', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', '\x01', 'image/jpeg')$$) = 'There is room for 200 photos. Remove one to add another.');
select pg_temp.put('a', 'a', '\x05', 'image/jpeg');
select pg_temp.check('one of the 200 can still be replaced', (select picture = '\x05' from public.plan_photos where activity_id = '00000000-0000-0000-0002-00000000000a'));
select pg_temp.be(:keyB);
select pg_temp.put('b', 'b', '\x01', 'image/jpeg');
select pg_temp.check('another household has its own 200', (select count(*) = 1 from public.plan_photos));
select pg_temp.be(:keyA);
update public.plan_photos set left_at = now() - interval '2 days' where activity_id = '00000000-0000-0000-0003-000000000001';
insert into public.plan_photos (activity_id, space_id, trip_id, picture, type) values ('00000000-0000-0000-0003-000000000199', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000a', '\x01', 'image/jpeg');
select pg_temp.check('one set aside for over a day makes room', (select count(*) = 200 and count(*) filter (where activity_id = '00000000-0000-0000-0003-000000000001') = 0 from public.plan_photos));

-- Deleting the whole trip and putting it back.
create table pg_temp.trip_gone as select * from public.trips where id = '00000000-0000-0000-0001-00000000000a';
create table pg_temp.plans_gone as select * from public.activities where trip_id = '00000000-0000-0000-0001-00000000000a';
delete from public.trips where id = '00000000-0000-0000-0001-00000000000a';
select pg_temp.check('a deleted trip sets its photos aside', (select count(*) = 200 and count(*) filter (where left_at is null) = 0 from public.plan_photos));
insert into public.trips (id, space_id, name, start_date, end_date) values ('00000000-0000-0000-0001-00000000000d', '00000000-0000-0000-0000-00000000000a', 'Trip D', '2027-02-01', '2027-02-03');
insert into public.activities (id, space_id, trip_id, title, day) values ('00000000-0000-0000-0002-00000000000d', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000d', 'Brunch', '2027-02-02');
insert into public.plan_photos (activity_id, space_id, trip_id, picture, type) values ('00000000-0000-0000-0002-00000000000d', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0001-00000000000d', '\x06', 'image/jpeg');
select pg_temp.check('they do not use up the room of another trip', (select count(*) = 201 from public.plan_photos));
reset role;
update public.plan_photos set left_at = now() - interval '29 days' where trip_id = '00000000-0000-0000-0001-00000000000a';
select pg_temp.be(:keyA);
insert into public.space_snapshots (space_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}');
select pg_temp.check('they are still there after 29 days', (select count(*) = 201 from public.plan_photos));
insert into public.trips select * from pg_temp.trip_gone;
insert into public.activities select * from pg_temp.plans_gone;
select pg_temp.check('and come back with the trip', (select count(*) = 200 and count(*) filter (where left_at is not null) = 0 and count(*) filter (where picture = '\x05') = 1 from public.plan_photos where trip_id = '00000000-0000-0000-0001-00000000000a'));

-- For good.
delete from public.trips where id = '00000000-0000-0000-0001-00000000000a';
reset role;
update public.plan_photos set left_at = now() - interval '31 days' where trip_id = '00000000-0000-0000-0001-00000000000a';
select pg_temp.be(:keyA);
insert into public.space_snapshots (space_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}');
select pg_temp.check('after 30 days the next copy clears them', (select count(*) = 1 from public.plan_photos));
reset role;
select pg_temp.check('nobody can call the clearing themselves', not has_function_privilege('anon', 'private.clear_plan_photos(uuid)', 'execute'));
delete from public.spaces where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.check('a deleted household leaves none behind', (select count(*) = 0 from public.plan_photos where space_id = '00000000-0000-0000-0000-00000000000a'));

reset role;
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
