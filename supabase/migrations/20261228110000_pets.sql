-- Pets: who lives with the household, what each one needs while its people
-- are away, and what has been set out for a given trip.
--
-- None of this touches packing_items. What is left out for a sitter is not
-- luggage, so it can never show up in a packing count, a bag or an outfit.

-- Keys, the alarm, who to call: what a sitter needs that is not about one pet.
alter table public.spaces
  add column sitter_notes text check (length(sitter_notes) <= 2000);

-- A pet belongs to the household, like a person, so it is there on every trip.
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  name text not null check (length(name) between 1 and 40),
  kind text not null default 'other'
    check (kind in ('cat', 'dog', 'rabbit', 'small', 'bird', 'fish', 'reptile', 'other')),
  feeding text check (length(feeding) <= 1000),
  medication text check (length(medication) <= 1000),
  vet text check (length(vet) <= 1000),
  notes text check (length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (id, space_id)
);

-- A pet's two standing lists: what to leave out for a sitter, and what to
-- pack when it comes along. They are written once and reused on every trip.
create table public.pet_items (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  pet_id uuid not null,
  name text not null check (length(name) between 1 and 120),
  list text not null check (list in ('sitter', 'travel')),
  created_at timestamptz not null default now(),
  unique (id, space_id),
  foreign key (pet_id, space_id) references public.pets (id, space_id) on delete cascade
);

-- What happens to a pet on one trip. No row means a sitter looks after it at
-- home, which is the usual case and so needs no setting up.
create table public.trip_pets (
  trip_id uuid not null,
  pet_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  care text not null check (care in ('sitter', 'along', 'skip')),
  primary key (trip_id, pet_id),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (pet_id, space_id) references public.pets (id, space_id) on delete cascade
);

-- A tick: this thing is ready for this trip. The lists themselves stay with
-- the pet, so each trip starts with everything unticked.
create table public.trip_pet_checks (
  trip_id uuid not null,
  pet_item_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  checked_at timestamptz not null default now(),
  primary key (trip_id, pet_item_id),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (pet_item_id, space_id) references public.pet_items (id, space_id) on delete cascade
);

create index pets_space_idx on public.pets (space_id);
create index pet_items_pet_idx on public.pet_items (pet_id, space_id);
create index pet_items_space_idx on public.pet_items (space_id);
create index trip_pets_pet_idx on public.trip_pets (pet_id, space_id);
create index trip_pets_space_idx on public.trip_pets (space_id);
create index trip_pet_checks_item_idx on public.trip_pet_checks (pet_item_id, space_id);
create index trip_pet_checks_space_idx on public.trip_pet_checks (space_id);

alter table public.pets enable row level security;
alter table public.pet_items enable row level security;
alter table public.trip_pets enable row level security;
alter table public.trip_pet_checks enable row level security;

-- Rows only, as in 20261228070000_tighten_grants: the default privileges set
-- there already keep truncate, references and trigger away from new tables.
grant select, insert, update, delete
  on public.pets, public.pet_items, public.trip_pets, public.trip_pet_checks
  to anon, authenticated;

create policy "space members" on public.pets
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.pet_items
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.trip_pets
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.trip_pet_checks
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
