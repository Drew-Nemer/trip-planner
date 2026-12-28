-- Choices A, B and C of an outfit (migration outfit_choices): what a change
-- may write, that it is all or nothing, and that another household's key can
-- neither read nor change it.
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
insert into public.outfits (id, space_id, trip_id, name) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Dinner');
insert into public.packing_items (id, space_id, trip_id, name) values
  ('00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Black dress'),
  ('00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Camel coat'),
  ('00000000-0000-0000-0000-0000000000a5', '00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000a1', 'Grey cardigan'),
  ('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'Someone else''s coat');
insert into public.outfit_items (outfit_id, packing_item_id, space_id) values
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-0000000000a4', '00000000-0000-0000-0000-00000000000a');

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
-- Every piece with its mark, in one line.
create function pg_temp.worn() returns text language sql as $$
  select string_agg(p.name || ':' || coalesce(array_to_string(i.choices, '+'), 'all'), ', ' order by p.name)
  from public.outfit_items i join public.packing_items p on p.id = i.packing_item_id
$$;

\set keyA '''key-a-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'''
\set keyB '''key-b-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'''
\set dinner '''00000000-0000-0000-0000-0000000000a2'''

select pg_temp.be(:keyA);
select pg_temp.check('an outfit starts with one choice', (select choice_count = 1 and chosen_choice is null from public.outfits));
select pg_temp.check('its pieces are worn in all of them', pg_temp.worn() = 'Black dress:all, Camel coat:all');

select pg_temp.check('a second choice is saved', public.save_outfit_choices(:dinner, 1, 2, null,
  '[{"packing_item_id":"00000000-0000-0000-0000-0000000000a4","choices":[1]},{"packing_item_id":"00000000-0000-0000-0000-0000000000a5","choices":[2]}]', '{}'));
select pg_temp.check('with the pieces marked', pg_temp.worn() = 'Black dress:all, Camel coat:1, Grey cardigan:2');

select pg_temp.check('a change worked out from an old count is turned away', not public.save_outfit_choices(:dinner, 1, 3, null, '[]', array['00000000-0000-0000-0000-0000000000a3']::uuid[]));
select pg_temp.check('and changes nothing', pg_temp.worn() = 'Black dress:all, Camel coat:1, Grey cardigan:2' and (select choice_count = 2 from public.outfits));

select pg_temp.check('a choice that does not exist cannot be picked', pg_temp.refused($$select public.save_outfit_choices('00000000-0000-0000-0000-0000000000a2', 2, 2, 3, '[]', '{}')$$));
select pg_temp.check('a fourth choice is refused', pg_temp.refused($$select public.save_outfit_choices('00000000-0000-0000-0000-0000000000a2', 2, 4, null, '[]', '{}')$$));
select pg_temp.check('a mark for no choice is refused, with everything else in the change', pg_temp.refused($$select public.save_outfit_choices('00000000-0000-0000-0000-0000000000a2', 2, 3, 1, '[{"packing_item_id":"00000000-0000-0000-0000-0000000000a3","choices":[]}]', array['00000000-0000-0000-0000-0000000000a4']::uuid[])$$));
select pg_temp.check('so nothing of it is left behind', pg_temp.worn() = 'Black dress:all, Camel coat:1, Grey cardigan:2' and (select choice_count = 2 and chosen_choice is null from public.outfits));
select pg_temp.check('another household''s piece cannot be worn', pg_temp.refused($$select public.save_outfit_choices('00000000-0000-0000-0000-0000000000a2', 2, 2, null, '[{"packing_item_id":"00000000-0000-0000-0000-0000000000b3","choices":null}]', '{}')$$));

select pg_temp.check('going back to one choice drops the other''s piece', public.save_outfit_choices(:dinner, 2, 1, null,
  '[{"packing_item_id":"00000000-0000-0000-0000-0000000000a4","choices":null}]', array['00000000-0000-0000-0000-0000000000a5']::uuid[]) and pg_temp.worn() = 'Black dress:all, Camel coat:all');
select pg_temp.check('and leaves it on the packing list', (select count(*) = 1 from public.packing_items where name = 'Grey cardigan'));

select pg_temp.be(:keyB);
select pg_temp.check('another household cannot change it', pg_temp.refused($$select public.save_outfit_choices('00000000-0000-0000-0000-0000000000a2', 1, 2, null, '[]', '{}')$$));
select pg_temp.check('or see it', (select count(*) = 0 from public.outfits));

reset role;
select pg_temp.check('and it did not change', (select choice_count = 1 from public.outfits));
select case when pass then 'ok   ' else 'FAIL ' end || test from pg_temp.results order by n;
select 'TOTAL ' || count(*) filter (where pass) || ' of ' || count(*) || ' passed' from pg_temp.results;
rollback;
