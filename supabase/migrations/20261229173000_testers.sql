-- Where the app's testers really go in it: which screens and buttons they
-- use, in what order, how fast, and when they turn back. A way through the
-- app that many taps wear down is where the official one should be.
--
-- Only for the people named in private.testers. Nobody is there by default,
-- and nothing in the app puts anyone there: whoever runs the app adds a
-- person who agreed to it, by hand. That person turns it off, and has what was
-- kept deleted, under Settings on their profile.
--
-- What a step can say is a word from the app's own list. Never a label from
-- the screen, because those hold the names of plans, people and places, and
-- never anything that was typed. The checks below refuse capitals, digits
-- and signs, so a name that slipped through would not fit. The time is
-- counted from the start of the visit, so nobody reads here at what hour
-- someone held their phone.
--
-- Both tables are private and granted to nobody. A household's link opens
-- everything else in it, but not this: the functions say whether it is on
-- and how much is kept, and never what.
--
-- Additive: nothing existing changes.

create table private.testers (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  person_id uuid not null unique,
  is_on boolean not null default true,
  created_at timestamptz not null default now(),
  foreign key (person_id, space_id) references public.people (id, space_id) on delete cascade
);
create index testers_space_idx on private.testers (space_id);

create table private.steps (
  id bigint generated always as identity primary key,
  tester_id uuid not null references private.testers (id) on delete cascade,
  -- One stretch of using the app, and the steps in it, counted from 1.
  visit uuid not null,
  n integer not null check (n between 1 and 100000),
  day date not null,
  -- Milliseconds since the visit began.
  at integer not null check (at >= 0),
  -- A tablet's width or more.
  wide boolean not null,
  did text not null check (did in ('open', 'back', 'tap', 'nothing', 'panel', 'shut')),
  screen text not null check (screen ~ '^[a-z][a-z ]{0,39}$'),
  -- The panel that lay over the screen.
  panel text check (panel ~ '^[a-z][a-z ]{0,39}$'),
  -- What was tapped.
  what text check (what ~ '^[a-z][a-z ]{0,39}$'),
  -- A step sent twice, because the answer to the first got lost, is one step.
  unique (visit, n)
);
create index steps_tester_idx on private.steps (tester_id, day);

alter table private.testers enable row level security;
alter table private.steps enable row level security;
revoke all on private.testers, private.steps from public, anon, authenticated;

-- The tester this phone belongs to, if its person is one. A household with
-- one person in it needs nobody to say who that is.
create function private.tester_here(person uuid) returns uuid
language sql stable security definer
set search_path = ''
as $$
  select t.id
  from private.testers t
  where t.space_id = (select private.current_space_id())
    and t.person_id = coalesce(person, (
      select (array_agg(p.id))[1]
      from public.people p
      where p.space_id = t.space_id
      having count(*) = 1
    ))
$$;

-- Steps are kept for 30 days.
create function private.tidy_steps() returns void
language sql security definer
set search_path = ''
as $$
  delete from private.steps where day < current_date - 30
$$;

-- Null for everyone who is no tester. How many steps are kept, never which.
create function public.recording(person uuid) returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'is_on', t.is_on,
    'kept', (select count(*) from private.steps s where s.tester_id = t.id)
  )
  from private.testers t
  where t.id = (select private.tester_here(person))
$$;

-- Keeps the steps a phone sends. False when it should stop: the person is no
-- tester, or has turned it off.
create function public.record_steps(person uuid, steps jsonb) returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  tester uuid := (
    select t.id from private.testers t
    where t.id = (select private.tester_here(person)) and t.is_on
  );
begin
  if tester is null then
    return false;
  end if;
  if jsonb_typeof(steps) is distinct from 'array' or jsonb_array_length(steps) > 500 then
    raise exception 'Too many steps at once' using errcode = '22023';
  end if;
  perform private.tidy_steps();
  -- Months of busy use fit in this. More than that is a fault, not a person.
  if (select count(*) from private.steps s where s.tester_id = tester) < 50000 then
    insert into private.steps (tester_id, visit, n, day, at, wide, did, screen, panel, what)
    select tester, s.visit, s.n,
      -- A phone's own clock can be wrong.
      least(greatest(s.day, current_date - 30), current_date + 1),
      s.at, s.wide, s.did, s.screen, s.panel, s.what
    from jsonb_to_recordset(steps) as s (
      visit uuid, n integer, day date, at integer, wide boolean,
      did text, screen text, panel text, what text
    )
    on conflict (visit, n) do nothing;
  end if;
  return true;
end
$$;

-- For the person themselves, on their profile.
create function public.set_recording(person uuid, is_on boolean) returns void
language sql security definer
set search_path = ''
as $$
  update private.testers t set is_on = set_recording.is_on
  where t.id = (select private.tester_here(person))
$$;

create function public.forget_steps(person uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from private.steps s where s.tester_id = (select private.tester_here(person))
$$;

revoke execute on function private.tester_here(uuid), private.tidy_steps()
  from public, anon, authenticated;
revoke execute on function
  public.recording(uuid), public.record_steps(uuid, jsonb),
  public.set_recording(uuid, boolean), public.forget_steps(uuid)
  from public;
grant execute on function
  public.recording(uuid), public.record_steps(uuid, jsonb),
  public.set_recording(uuid, boolean), public.forget_steps(uuid)
  to anon, authenticated;

-- Also when no tester opens the app any more. A plain Postgres (the checks on
-- GitHub, a laptop) has no clock of its own.
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tidy-steps', '23 8 * * *', 'select private.tidy_steps()');
  end if;
end $$;
