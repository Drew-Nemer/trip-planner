-- Trip planner schema.
--
-- Access model: there are no user accounts yet. Everything belongs to a
-- "space" (one household), and a space is reached with a secret key that the
-- app server sends as the `x-space-key` request header. Row level security
-- compares every row's space to the space that key belongs to, so the public
-- API key alone reads and writes nothing.

create schema if not exists private;

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  access_key text not null unique check (length(access_key) >= 32),
  name text not null check (length(name) between 1 and 80),
  created_at timestamptz not null default now()
);

create function private.request_space_key() returns text
language sql stable
set search_path = ''
as $$
  select nullif(current_setting('request.headers', true), '')::json ->> 'x-space-key'
$$;

-- Security definer so it can look a space up by key without granting anyone
-- read access to other spaces' rows.
create function private.current_space_id() returns uuid
language sql stable security definer
set search_path = ''
as $$
  select s.id from public.spaces s where s.access_key = private.request_space_key()
$$;

create table public.people (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  created_at timestamptz not null default now(),
  unique (id, space_id)
);

create table public.trips (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  name text not null check (length(name) between 1 and 80),
  destination text,
  start_date date not null,
  end_date date not null,
  notes text,
  created_at timestamptz not null default now(),
  unique (id, space_id),
  check (end_date >= start_date)
);

-- Everything scheduled on a trip: travel, lodging, meals, things to do.
-- Times are wall-clock times at the destination, so they carry no time zone.
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  trip_id uuid not null,
  title text not null check (length(title) between 1 and 120),
  category text not null default 'activity'
    check (category in ('travel', 'lodging', 'food', 'activity', 'downtime', 'other')),
  status text not null default 'planned'
    check (status in ('idea', 'planned', 'booked', 'done', 'skipped')),
  day date not null,
  start_time time,
  end_time time,
  -- Last day of a multi-day entry, such as a lodging check-out.
  end_day date,
  location text,
  url text,
  phone text,
  confirmation text,
  cost numeric(10, 2) check (cost >= 0),
  notes text,
  created_at timestamptz not null default now(),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  check (end_day is null or end_day >= day)
);

create table public.packing_items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  trip_id uuid not null,
  name text not null check (length(name) between 1 and 120),
  category text not null default 'other'
    check (category in ('clothing', 'shoes', 'toiletries', 'health', 'electronics', 'documents', 'gear', 'other')),
  -- Null means the item is shared.
  person_id uuid,
  bag text,
  quantity integer not null default 1 check (quantity between 1 and 99),
  packed boolean not null default false,
  packed_at timestamptz,
  created_at timestamptz not null default now(),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (person_id, space_id) references public.people (id, space_id) on delete set null (person_id)
);

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null,
  trip_id uuid not null,
  title text not null check (length(title) between 1 and 160),
  person_id uuid,
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (person_id, space_id) references public.people (id, space_id) on delete set null (person_id)
);

create index people_space_idx on public.people (space_id);
create index trips_space_idx on public.trips (space_id, start_date);
create index activities_trip_idx on public.activities (trip_id, space_id, day, start_time);
create index packing_items_trip_idx on public.packing_items (trip_id, space_id);
create index packing_items_person_idx on public.packing_items (person_id, space_id);
create index todos_trip_idx on public.todos (trip_id, space_id);
create index todos_person_idx on public.todos (person_id, space_id);

alter table public.spaces enable row level security;
alter table public.people enable row level security;
alter table public.trips enable row level security;
alter table public.activities enable row level security;
alter table public.packing_items enable row level security;
alter table public.todos enable row level security;

grant usage on schema private to anon, authenticated;
grant execute on function private.request_space_key(), private.current_space_id() to anon, authenticated;
grant select, insert, update on public.spaces to anon, authenticated;
grant select, insert, update, delete
  on public.people, public.trips, public.activities, public.packing_items, public.todos
  to anon, authenticated;

-- A space can be created by anyone, but only under the key they are sending,
-- and can then only be seen or renamed by requests that carry that key.
create policy "create a space under your own key" on public.spaces
  for insert to anon, authenticated
  with check (access_key = (select private.request_space_key()));
create policy "read your space" on public.spaces
  for select to anon, authenticated
  using (access_key = (select private.request_space_key()));
create policy "rename your space" on public.spaces
  for update to anon, authenticated
  using (access_key = (select private.request_space_key()))
  with check (access_key = (select private.request_space_key()));

create policy "space members" on public.people
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.trips
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.activities
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.packing_items
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.todos
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
