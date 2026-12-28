-- Outfits: named looks built from packing items and worn for plans.
-- Also widens the plan and packing categories.

alter table public.activities
  drop constraint activities_category_check,
  add constraint activities_category_check
    check (category in ('travel', 'lodging', 'food', 'activity', 'photo', 'downtime', 'other')),
  add constraint activities_id_space_key unique (id, space_id);

alter table public.packing_items
  drop constraint packing_items_category_check,
  add constraint packing_items_category_check
    check (category in (
      'clothing', 'shoes', 'accessories', 'beauty', 'toiletries', 'health',
      'electronics', 'documents', 'gear', 'other'
    )),
  add constraint packing_items_id_space_key unique (id, space_id);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  trip_id uuid not null,
  name text not null check (length(name) between 1 and 80),
  person_id uuid,
  -- Hair, makeup and anything else that is planned but not packed.
  styling text check (length(styling) <= 500),
  -- Inspiration links, one per line.
  inspo text check (length(inspo) <= 2000),
  notes text check (length(notes) <= 2000),
  created_at timestamptz not null default now(),
  unique (id, space_id),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (person_id, space_id) references public.people (id, space_id) on delete set null (person_id)
);

-- The pieces in an outfit. A piece is a packing item, so it is packed once
-- however many outfits it appears in.
create table public.outfit_items (
  outfit_id uuid not null,
  packing_item_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  primary key (outfit_id, packing_item_id),
  foreign key (outfit_id, space_id) references public.outfits (id, space_id) on delete cascade,
  foreign key (packing_item_id, space_id) references public.packing_items (id, space_id) on delete cascade
);

-- The plans an outfit is worn for.
create table public.outfit_activities (
  outfit_id uuid not null,
  activity_id uuid not null,
  space_id uuid not null references public.spaces (id) on delete cascade,
  primary key (outfit_id, activity_id),
  foreign key (outfit_id, space_id) references public.outfits (id, space_id) on delete cascade,
  foreign key (activity_id, space_id) references public.activities (id, space_id) on delete cascade
);

create index outfits_trip_idx on public.outfits (trip_id, space_id);
create index outfits_person_idx on public.outfits (person_id, space_id);
create index outfit_items_item_idx on public.outfit_items (packing_item_id, space_id);
create index outfit_items_space_idx on public.outfit_items (space_id);
create index outfit_activities_activity_idx on public.outfit_activities (activity_id, space_id);
create index outfit_activities_space_idx on public.outfit_activities (space_id);

alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.outfit_activities enable row level security;

grant select, insert, update, delete
  on public.outfits, public.outfit_items, public.outfit_activities
  to anon, authenticated;

create policy "space members" on public.outfits
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.outfit_items
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.outfit_activities
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
