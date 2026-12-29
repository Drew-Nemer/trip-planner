-- "It's fine". The app reads a trip for mistakes, such as two plans at once,
-- and works the list out afresh each time; nothing of it is stored. What is
-- stored is which of them someone has looked at and is happy with, so that
-- it is not brought up again. A row is only ever a problem's name.

create table public.quiet_checks (
  trip_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  -- "clash:2027-01-02:<plan>:<plan>": what kind of problem, the day and the
  -- plans. Another day or another plan is another problem, and asks again.
  key text not null check (length(key) between 1 and 200),
  created_at timestamptz not null default now(),
  primary key (trip_id, key),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade
);

create index quiet_checks_space_idx on public.quiet_checks (space_id);

alter table public.quiet_checks enable row level security;
grant select, insert, update, delete on public.quiet_checks to anon, authenticated;
revoke truncate, references, trigger on public.quiet_checks from anon, authenticated;
create policy "space members" on public.quiet_checks
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
