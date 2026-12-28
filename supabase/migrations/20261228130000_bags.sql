-- Bags as real things, and details that follow the kind of item.
--
-- A bag belongs to the household, and to one person or to everyone. It lives
-- on between trips, and a trip says which bags are coming. An item points at
-- its bag. Until now a bag was only a name typed on the item.
--
-- Additive: nothing is dropped. `packing_items.bag` stays as the bag's name
-- for readers that only show it, and the app keeps it in step with `bag_id`.
-- `packing_items.pocket` is still the pocket's name; the bag lists its pockets.

create table public.bags (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.spaces (id) on delete cascade,
  -- Null means the bag is shared.
  person_id uuid,
  name text not null check (length(name) between 1 and 40),
  -- What sort of bag it is, which gives it its picture. The app holds the list.
  kind text not null default 'suitcase' check (length(kind) between 1 and 20),
  -- A named colour from the app's short list, so two bags can be told apart.
  color text check (length(color) between 1 and 20),
  -- Pocket and compartment names, in the order they are shown.
  pockets text[] not null default '{}'
    check (coalesce(array_length(pockets, 1), 0) <= 12),
  created_at timestamptz not null default now(),
  unique (id, space_id),
  foreign key (person_id, space_id) references public.people (id, space_id) on delete set null (person_id)
);

-- Which of the household's bags are coming on a trip.
create table public.trip_bags (
  trip_id uuid not null,
  bag_id uuid not null,
  space_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (trip_id, bag_id),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade,
  foreign key (bag_id, space_id) references public.bags (id, space_id) on delete cascade
);

alter table public.packing_items
  add column bag_id uuid,
  -- Facts that only some kinds of item have: when a medicine is taken,
  -- whether it stays with you, whether it needs charging the night before.
  add column details jsonb not null default '{}'::jsonb
    check (jsonb_typeof(details) = 'object'),
  add constraint packing_items_bag_fkey
    foreign key (bag_id, space_id) references public.bags (id, space_id)
    on delete set null (bag_id);

create index bags_space_idx on public.bags (space_id);
create index trip_bags_bag_idx on public.trip_bags (bag_id, space_id);
create index packing_items_bag_idx on public.packing_items (bag_id, space_id);

alter table public.bags enable row level security;
alter table public.trip_bags enable row level security;

grant select, insert, update, delete on public.bags, public.trip_bags
  to anon, authenticated;
revoke truncate, references, trigger on public.bags, public.trip_bags
  from anon, authenticated;

create policy "space members" on public.bags
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));
create policy "space members" on public.trip_bags
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (space_id = (select private.current_space_id()));

-- Carry over the bags that were typed as names, as one statement that is
-- safe to run again: it only touches items that have a typed bag name and no
-- bag yet, so nothing is made twice. Names match without regard to case or
-- surrounding spaces, so "Carry-on" and "carry-on " become one bag.
do $$
begin
  -- 1. One bag for each name a household typed. It is a person's bag when
  --    everything in it is theirs, and shared otherwise.
  insert into public.bags (space_id, person_id, name, kind, pockets)
  select
    i.space_id,
    case
      when count(distinct i.person_id) = 1 and count(*) = count(i.person_id)
        then (array_agg(i.person_id))[1]
    end,
    min(btrim(i.bag)),
    case
      when lower(btrim(i.bag)) like '%backpack%' then 'backpack'
      when lower(btrim(i.bag)) like '%carry%' then 'carry_on'
      when lower(btrim(i.bag)) like '%duff%' then 'duffel'
      when lower(btrim(i.bag)) like '%tote%' then 'tote'
      when lower(btrim(i.bag)) like '%purse%' or lower(btrim(i.bag)) like '%handbag%' then 'handbag'
      when lower(btrim(i.bag)) like '%toiletr%' or lower(btrim(i.bag)) like '%makeup%' then 'toiletry'
      when lower(btrim(i.bag)) like '%garment%' then 'garment'
      else 'suitcase'
    end,
    coalesce(
      array_agg(distinct btrim(i.pocket))
        filter (where btrim(coalesce(i.pocket, '')) <> ''),
      '{}'
    )
  from public.packing_items i
  where i.bag_id is null
    and btrim(coalesce(i.bag, '')) <> ''
    and not exists (
      select 1 from public.bags b
      where b.space_id = i.space_id and lower(b.name) = lower(btrim(i.bag))
    )
  group by i.space_id, lower(btrim(i.bag));

  -- 2. Point each item at its bag, and tidy the typed name to match.
  update public.packing_items i
  set bag_id = b.id, bag = b.name
  from public.bags b
  where i.bag_id is null
    and btrim(coalesce(i.bag, '')) <> ''
    and b.space_id = i.space_id
    and lower(b.name) = lower(btrim(i.bag));

  -- 3. A pocket typed on an item belongs on its bag's list of pockets.
  update public.bags b
  set pockets = b.pockets || extra.names
  from (
    select i.bag_id, array_agg(distinct btrim(i.pocket)) as names
    from public.packing_items i
    join public.bags own on own.id = i.bag_id
    where btrim(coalesce(i.pocket, '')) <> ''
      and not (btrim(i.pocket) = any (own.pockets))
    group by i.bag_id
  ) extra
  where extra.bag_id = b.id;

  -- 4. A bag with things in it for a trip is coming on that trip.
  insert into public.trip_bags (trip_id, bag_id, space_id)
  select distinct i.trip_id, i.bag_id, i.space_id
  from public.packing_items i
  where i.bag_id is not null
  on conflict do nothing;
end
$$;
