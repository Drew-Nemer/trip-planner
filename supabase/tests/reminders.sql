-- Rules for reminders (migrations 20261228235500_reminders and
-- 20261229161000_better_reminders).
-- Proves that a household sees only its own phones and reminders, that the
-- public key alone reads no one's, that a code works once and not for long,
-- that a plan that moved is never announced at its old time, and that one
-- call can only speak for what it was given.
--
-- Run against a scratch database that has every migration applied:
--   psql -d <scratch database> -f supabase/tests/reminders.sql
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
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'Trip A', '2027-01-01', '2027-01-03'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'Trip B', '2027-01-01', '2027-01-03');
insert into public.activities (id, space_id, trip_id, title, category, day, start_time) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Dinner', 'food', '2027-01-01', '18:45'),
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Lunch', 'food', '2027-01-01', '12:00'),
  ('00000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'Dinner', 'food', '2027-01-01', '18:45');

create table pg_temp.results (n serial, test text, pass boolean);
grant all on pg_temp.results to anon, authenticated;
grant usage on sequence pg_temp.results_n_seq to anon, authenticated;
create function pg_temp.be(role_name text, space_key text) returns void language plpgsql as $$
begin
  perform set_config('role', role_name, true);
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

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''

-- Household A puts a phone and two reminders on its list, both due now.
select pg_temp.be('anon', :keyA);
insert into public.push_devices (id, space_id, endpoint, p256dh, auth) values
  ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-00000000000a', 'https://push.example/a', 'p', 'a');
insert into public.reminders (id, space_id, trip_id, activity_id, kind, send_at, useless_after, title, path) values
  ('00000000-0000-0000-0000-0000000000a6', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'leave', now() - interval '1 minute', now() + interval '10 minutes', 'Leave by 6:15 PM for dinner', '/t/a?day=2027-01-01'),
  ('00000000-0000-0000-0000-0000000000a7', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'leave', now() - interval '1 minute', now() + interval '10 minutes', 'Leave by 11:30 AM for lunch', '/t/a?day=2027-01-01'),
  ('00000000-0000-0000-0000-0000000000a8', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a3', 'evening', now() - interval '3 hours', now() - interval '1 minute', 'Too late to send', '/t/a?day=2027-01-01'),
  ('00000000-0000-0000-0000-0000000000a9', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'evening', now() + interval '1 hour', now() + interval '3 hours', 'Not yet', '/t/a?day=2027-01-01');
select pg_temp.check('a household keeps its own phone and reminders', (select count(*) = 4 from public.reminders) and (select count(*) = 1 from public.push_devices));

select pg_temp.be('anon', :keyB);
select pg_temp.check('another household sees none of them', (select count(*) = 0 from public.reminders) and (select count(*) = 0 from public.push_devices));
select pg_temp.check('nor deletes them', pg_temp.refused('delete from public.reminders') and pg_temp.refused('delete from public.push_devices'));
select pg_temp.check('nor adds a phone to them', pg_temp.refused($$insert into public.push_devices (space_id, endpoint, p256dh, auth) values ('00000000-0000-0000-0000-00000000000a', 'https://push.example/b', 'p', 'a')$$));
select pg_temp.check('nor hangs a reminder on their plan', pg_temp.refused($$insert into public.reminders (space_id, trip_id, activity_id, kind, send_at, useless_after, title, path) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000a2', 'leave', now(), now() + interval '1 hour', 'x', '/t/x')$$));
insert into public.push_devices (id, space_id, endpoint, p256dh, auth) values
  ('00000000-0000-0000-0000-0000000000b5', '00000000-0000-0000-0000-00000000000b', 'https://push.example/b', 'p', 'a');

-- With only the public key.
select pg_temp.be('anon', null);
select pg_temp.check('no key sees nothing', (select count(*) = 0 from public.reminders) and (select count(*) = 0 from public.push_devices));
select pg_temp.check('a made-up code gets nothing', public.claim_reminders(gen_random_uuid()) is null);
select pg_temp.check('codes cannot be read', pg_temp.refused('select * from private.reminder_batches'));
select pg_temp.check('nor made', pg_temp.refused('insert into private.reminder_batches default values'));
select pg_temp.check('the app cannot be woken from outside', pg_temp.refused('select private.wake_for_reminders()'));

-- A real code: once, and only while fresh.
reset role;
insert into private.app_address (address) values ('https://app.example') on conflict (only_one) do update set address = excluded.address;
insert into private.reminder_batches (code, made_at) values
  ('10000000-0000-4000-8000-000000000001', now()),
  ('10000000-0000-4000-8000-000000000002', now() - interval '3 minutes'),
  ('10000000-0000-4000-8000-000000000003', now());
create table pg_temp.given (batch int, work jsonb);
grant all on pg_temp.given to anon;
select pg_temp.be('anon', null);
select pg_temp.check('a stale code gets nothing', public.claim_reminders('10000000-0000-4000-8000-000000000002') is null);
insert into pg_temp.given select 1, public.claim_reminders('10000000-0000-4000-8000-000000000001');
select pg_temp.check('a fresh code gets what is due and still useful', (select jsonb_array_length(work -> 'reminders') = 2 from pg_temp.given where batch = 1));
select pg_temp.check('with the page inside the household', (select work #>> '{reminders,0,path}' = '/s/key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/t/a?day=2027-01-01' from pg_temp.given where batch = 1));
select pg_temp.check('and only that household''s phone', (select work #>> '{reminders,0,devices,0,endpoint}' = 'https://push.example/a' and jsonb_array_length(work #> '{reminders,0,devices}') = 1 from pg_temp.given where batch = 1));
select pg_temp.check('the same code twice gets nothing', public.claim_reminders('10000000-0000-4000-8000-000000000001') is null);
insert into pg_temp.given select 3, public.claim_reminders('10000000-0000-4000-8000-000000000003');
select pg_temp.check('a second call does not send them again', (select work -> 'reminders' = '[]'::jsonb from pg_temp.given where batch = 3));

-- Saying how it went.
select public.settle_reminders('10000000-0000-4000-8000-000000000003', array['00000000-0000-0000-0000-0000000000a6']::uuid[], '{}', '{}', array['00000000-0000-0000-0000-0000000000a5']::uuid[]);
select public.settle_reminders(gen_random_uuid(), array['00000000-0000-0000-0000-0000000000a6']::uuid[], '{}', '{}', '{}');
reset role;
select pg_temp.check('one call cannot settle another''s', (select count(*) = 0 from public.reminders where sent_at is not null) and (select gone_at is null from public.push_devices where endpoint = 'https://push.example/a'));
select pg_temp.be('anon', null);
select public.settle_reminders('10000000-0000-4000-8000-000000000001', array['00000000-0000-0000-0000-0000000000a6']::uuid[], array['00000000-0000-0000-0000-0000000000a7']::uuid[], '{}', array['00000000-0000-0000-0000-0000000000b5']::uuid[]);
reset role;
select pg_temp.check('sent is sent', (select sent_at is not null from public.reminders where id = '00000000-0000-0000-0000-0000000000a6'));
select pg_temp.check('another household''s phone is left alone', (select gone_at is null from public.push_devices where endpoint = 'https://push.example/b'));
select pg_temp.check('one to try again is due again', (select array_agg(id) = array['00000000-0000-0000-0000-0000000000a7']::uuid[] from private.reminders_due()));

-- A phone that is gone, and a phone that wants only the other kind.
update public.push_devices set kinds = '{evening}' where endpoint = 'https://push.example/a';
select pg_temp.check('a kind that is off is not due', (select count(*) = 0 from private.reminders_due()));
update public.push_devices set kinds = default, gone_at = now() where endpoint = 'https://push.example/a';
select pg_temp.check('nothing is due for a phone that is gone', (select count(*) = 0 from private.reminders_due()));

-- Whose phone it is, and the trips to write again.
insert into public.people (id, space_id, name) values
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-00000000000a', 'Sam'),
  ('00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-00000000000b', 'Alex');
select pg_temp.be('anon', :keyA);
select pg_temp.check('a phone cannot be given to someone of another household', pg_temp.refused($$update public.push_devices set person_id = '00000000-0000-0000-0000-0000000000b4'$$));
update public.push_devices set gone_at = null, person_id = '00000000-0000-0000-0000-0000000000a4';
insert into public.reminders (space_id, trip_id, activity_id, kind, send_at, useless_after, title, path) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2', 'ready', now() - interval '1 minute', now() + interval '10 minutes', 'Get ready', '/t/a/outfits?look=x');
reset role;
select pg_temp.check('time to get ready is off until it is asked for', (select count(*) = 0 from private.reminders_due() where kind = 'ready'));
update public.push_devices set kinds = '{leave,ready}' where endpoint = 'https://push.example/a';
select pg_temp.check('and due once it is', (select count(*) = 1 from private.reminders_due() where kind = 'ready'));
update public.trips set start_date = current_date, end_date = current_date + 3 where id = '00000000-0000-0000-0000-0000000000a1';
update public.trips set start_date = current_date + 30, end_date = current_date + 33 where id = '00000000-0000-0000-0000-0000000000b1';
select pg_temp.check('only a trip under way is written again', (select array_agg(trip) = array['00000000-0000-0000-0000-0000000000a1']::uuid[] from private.trips_to_rewrite()));
insert into private.reminder_batches (code, rewrite) values
  ('10000000-0000-4000-8000-000000000004', false),
  ('10000000-0000-4000-8000-000000000005', true);
select pg_temp.be('anon', null);
select pg_temp.check('which trips those are cannot be asked', pg_temp.refused('select * from private.trips_to_rewrite()'));
insert into pg_temp.given select 4, public.claim_reminders('10000000-0000-4000-8000-000000000004');
insert into pg_temp.given select 5, public.claim_reminders('10000000-0000-4000-8000-000000000005');
select pg_temp.check('a phone says whose it is', (select work #>> '{reminders,0,devices,0,person}' = '00000000-0000-0000-0000-0000000000a4' from pg_temp.given where batch = 4));
select pg_temp.check('a call for reminders names no trips', (select work -> 'rewrite' = '[]'::jsonb from pg_temp.given where batch = 4));
select pg_temp.check('the other call does', (select work -> 'rewrite' = jsonb_build_array(jsonb_build_object('household', 'key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'trip', '00000000-0000-0000-0000-0000000000a1')) from pg_temp.given where batch = 5));
reset role;
delete from public.people where id = '00000000-0000-0000-0000-0000000000a4';
select pg_temp.check('a phone outlives the person it was for', (select count(*) = 1 and bool_and(person_id is null) from public.push_devices where endpoint = 'https://push.example/a'));

-- Plans change.
select pg_temp.be('anon', :keyA);
update public.activities set notes = 'Window table' where id = '00000000-0000-0000-0000-0000000000a2';
select pg_temp.check('a note on the plan keeps its reminder', (select count(*) = 1 from public.reminders where title = 'Not yet'));
update public.activities set start_time = '19:30' where id = '00000000-0000-0000-0000-0000000000a2';
select pg_temp.check('a new time forgets the old reminder', (select count(*) = 0 from public.reminders where title = 'Not yet'));
select pg_temp.check('but not that one was sent', (select count(*) = 1 from public.reminders where sent_at is not null));
delete from public.activities where id = '00000000-0000-0000-0000-0000000000a3';
select pg_temp.check('a deleted plan takes its reminders along', (select count(*) = 0 from public.reminders where activity_id = '00000000-0000-0000-0000-0000000000a3'));

reset role;
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
