-- What the app keeps of its testers' way through it (migration testers): only
-- of the people named as one, only words from the app's own list, and no
-- household can read or change another's, or read the steps at all.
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
insert into public.people (id, space_id, name) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-00000000000a', 'Ida'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', 'Max'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-00000000000b', 'Ana');
insert into private.testers (space_id, person_id) values
  ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1');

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
-- One tap on the day page, with what is given changed.
create function pg_temp.step(changes jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object(
    'visit', '00000000-0000-0000-0000-0000000000f1', 'n', 1, 'day', current_date,
    'at', 1200, 'wide', false, 'did', 'tap', 'screen', 'one day', 'what', 'a plan'
  ) || changes)
$$;

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
\set ida '''00000000-0000-0000-0000-0000000000a1'''
\set max '''00000000-0000-0000-0000-0000000000a2'''
\set ana '''00000000-0000-0000-0000-0000000000b1'''

select pg_temp.be(:keyA);
select pg_temp.check('a tester is one', public.recording(:ida) = '{"is_on": true, "kept": 0}');
select pg_temp.check('the other person of the household is not', public.recording(:max) is null);
select pg_temp.check('nor is a phone that has not said whose it is, with two people', public.recording(null) is null);
select pg_temp.check('a tester''s step is kept', public.record_steps(:ida, pg_temp.step()));
select pg_temp.check('the same one again too, once', public.record_steps(:ida, pg_temp.step()));
select pg_temp.check('nobody else''s is', not public.record_steps(:max, pg_temp.step('{"n": 2}')));
select pg_temp.check('a name is refused', pg_temp.refused(format('select public.record_steps(%L, %L)', :ida, pg_temp.step('{"n": 3, "what": "Dinner at Prohibition Pig"}'))));
select pg_temp.check('and a time or a number', pg_temp.refused(format('select public.record_steps(%L, %L)', :ida, pg_temp.step('{"n": 3, "screen": "dinner 7pm"}'))));
select pg_temp.check('and a kind of step there is not', pg_temp.refused(format('select public.record_steps(%L, %L)', :ida, pg_temp.step('{"n": 3, "did": "typed"}'))));
select pg_temp.check('how many are kept can be read', public.recording(:ida) ->> 'kept' = '1');
select pg_temp.check('but no step', pg_temp.refused('select * from private.steps'));
select pg_temp.check('nor who is a tester', pg_temp.refused('select * from private.testers'));
select pg_temp.check('nobody makes themselves one', pg_temp.refused(format('insert into private.testers (space_id, person_id) values (%L, %L)', '00000000-0000-0000-0000-00000000000a', :max)));

select pg_temp.be(:keyB);
select pg_temp.check('another household sees nothing of it', public.recording(:ida) is null);
select pg_temp.check('and adds nothing to it', not public.record_steps(:ida, pg_temp.step('{"n": 4}')));
select public.set_recording(:ida, false);
select public.forget_steps(:ida);
select pg_temp.check('and is no tester with its only person', public.recording(null) is null);

select pg_temp.be('no-such-key');
select pg_temp.check('without a key there is nothing', public.recording(:ida) is null and not public.record_steps(:ida, pg_temp.step()));

select pg_temp.be(:keyA);
select pg_temp.check('another household turned nothing off and deleted nothing', public.recording(:ida) = '{"is_on": true, "kept": 1}');
select public.set_recording(:ida, false);
select pg_temp.check('turned off, nothing more is kept', not public.record_steps(:ida, pg_temp.step('{"n": 5}')));
select pg_temp.check('what was kept stays until it is deleted', public.recording(:ida) = '{"is_on": false, "kept": 1}');
select public.forget_steps(:ida);
select pg_temp.check('deleted, it is gone', public.recording(:ida) = '{"is_on": false, "kept": 0}');
select public.set_recording(:ida, true);
select pg_temp.check('and it can be on again', public.record_steps(:ida, pg_temp.step('{"day": "2001-01-01"}')));

reset role;
select pg_temp.check('a day long gone is held to 30 days', (select bool_and(day = current_date - 30) from private.steps));
update private.steps set day = current_date - 31;
select private.tidy_steps();
select pg_temp.check('after 30 days a step goes by itself', (select count(*) = 0 from private.steps));
insert into private.testers (space_id, person_id) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1');
select pg_temp.be(:keyB);
select pg_temp.check('with one person in the household, the phone is theirs', public.record_steps(null, pg_temp.step()));
reset role;
delete from public.people where name = 'Ana';
select pg_temp.check('a removed person takes all of it along', (select count(*) = 0 from private.steps));
select pg_temp.check('no copy of a household holds any of this', not exists (select 1 from private.backup_tables() t where t in ('testers', 'steps')));

select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
