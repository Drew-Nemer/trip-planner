-- Deleted plans (migration deleted_plans): a household can write down what it
-- deleted and read it again, nobody can erase it, another household's key can
-- neither read nor change it, and the plan's photo waits as long as it does.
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
insert into public.activities (id, space_id, trip_id, title, day) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Slow brunch', '2027-01-02'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Skating', '2027-01-02'),
  ('00000000-0000-0000-0000-0000000000d3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Dinner', '2027-01-02');

create table pg_temp.results (n serial, test text, pass boolean);
grant all on pg_temp.results to anon, authenticated;
grant usage on sequence pg_temp.results_n_seq to anon, authenticated;
create function pg_temp.be(space_key text) returns void language plpgsql as $$
begin
  perform set_config('role', 'anon', true);
  perform set_config('request.headers', json_build_object('x-space-key', space_key)::text, true);
end $$;
create function pg_temp.check(test text, pass boolean) returns void language sql as $$
  insert into pg_temp.results (test, pass) values (test, coalesce(pass, false))
$$;
-- True when the change is refused with an error.
create function pg_temp.refused(statement text) returns boolean language plpgsql as $$
begin
  execute statement;
  return false;
exception when others then return true;
end $$;
-- What the app does when a plan is deleted: write it down, then delete it.
create function pg_temp.drop_plan(plan_id uuid) returns void language plpgsql as $$
begin
  insert into public.deleted_plans (id, space_id, trip_id, plan)
    select a.id, a.space_id, a.trip_id, to_jsonb(a) - 'space_id' from public.activities a where a.id = plan_id
    on conflict (id, space_id) do update set plan = excluded.plan, deleted_at = now();
  delete from public.activities where id = plan_id;
end $$;

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

select pg_temp.be(:keyA);
insert into public.plan_photos (activity_id, space_id, trip_id, kind, picture, type) values
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'photo', '\x01', 'image/jpeg'),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'ticket', '\x02', 'image/jpeg'),
  ('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'photo', '\x03', 'image/jpeg');
-- One picture is taken off its plan two days before the plan is deleted.
update public.plan_photos set left_at = now() - interval '2 days' where kind = 'ticket';
select pg_temp.drop_plan('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check('a deleted plan is written down', (select count(*) = 1 and bool_and(plan ->> 'title' = 'Slow brunch') from public.deleted_plans));
select pg_temp.check('and nobody can erase it', pg_temp.refused('delete from public.deleted_plans'));
select pg_temp.check('what is no plan is refused', pg_temp.refused($$insert into public.deleted_plans (id, space_id, trip_id, plan) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '[]')$$));
select pg_temp.check('so is one as long as a book', pg_temp.refused($$insert into public.deleted_plans (id, space_id, trip_id, plan) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', jsonb_build_object('notes', repeat('x', 20001)))$$));
select pg_temp.check('so is a row for another household', pg_temp.refused($$insert into public.deleted_plans (id, space_id, trip_id, plan) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', '{}')$$));
select pg_temp.check('and one of their own on another household''s trip', pg_temp.refused($$insert into public.deleted_plans (id, space_id, trip_id, plan) values (gen_random_uuid(), '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000b1', '{}')$$));

select pg_temp.be(:keyB);
select pg_temp.check('another household cannot see it', (select count(*) = 0 from public.deleted_plans));
update public.deleted_plans set plan = '{"title": "changed"}';
insert into public.deleted_plans (id, space_id, trip_id, plan) values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', '{"title": "theirs"}');
select pg_temp.be('');
select pg_temp.check('nobody sees it without a key', (select count(*) = 0 from public.deleted_plans));
select pg_temp.be(:keyA);
select pg_temp.check('and another household could not change it or take its place', (select count(*) = 1 and bool_and(plan ->> 'title' = 'Slow brunch') from public.deleted_plans));

-- The photos, ten days on. Skating was deleted by a version that writes
-- nothing down, so its photo has nothing to wait for.
delete from public.activities where id = '00000000-0000-0000-0000-0000000000d2';
reset role;
update public.deleted_plans set deleted_at = now() - interval '10 days';
update public.plan_photos set left_at = left_at - interval '10 days';
select pg_temp.be(:keyA);
insert into public.space_snapshots (space_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}');
select pg_temp.check('the photo of a deleted plan waits with it, and no other does', (select count(*) = 1 and bool_and(picture = '\x01') from public.plan_photos));
insert into public.activities select * from jsonb_populate_record(null::public.activities, (select plan || jsonb_build_object('space_id', space_id) from public.deleted_plans));
select pg_temp.check('and shows again when the plan is back', (select count(*) = 1 and bool_and(left_at is null) from public.plan_photos));

-- Deleted once more, and left.
select pg_temp.drop_plan('00000000-0000-0000-0000-0000000000d1');
select pg_temp.check('deleting it again starts the time again', (select count(*) = 1 and bool_and(deleted_at = now()) from public.deleted_plans));
reset role;
update public.deleted_plans set deleted_at = now() - interval '31 days';
update public.plan_photos set left_at = now() - interval '31 days';
select pg_temp.be(:keyA);
insert into public.space_snapshots (space_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}');
select pg_temp.check('after 30 days its photo is cleared', (select count(*) = 0 from public.plan_photos));
select pg_temp.check('and the plan is still written down', (select count(*) = 1 from public.deleted_plans));

select pg_temp.drop_plan('00000000-0000-0000-0000-0000000000d3');
delete from public.trips where id = '00000000-0000-0000-0000-0000000000a1';
reset role;
select pg_temp.check('they go when their trip goes', (select count(*) = 0 from public.deleted_plans where space_id = '00000000-0000-0000-0000-00000000000a'));
select pg_temp.check('nobody can call the clearing themselves', not has_function_privilege('anon', 'private.clear_plan_photos(uuid)', 'execute'));
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
