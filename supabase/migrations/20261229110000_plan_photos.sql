-- One photo for a plan: the place, the dish, the view. And one picture of its
-- ticket, such as the code to scan at a gate.
--
-- The picture itself is kept here, small (300 KB at most), so it is guarded
-- by the same rule as the plan it belongs to and there is no second store to
-- look after. Lists read `activity_id` and `changed_at` only. The picture is
-- read one at a time, from its own address.
--
-- A photo is not tied to its plan by a foreign key, so that undoing a delete
-- brings it back: when a plan goes, its photo is set aside (`left_at`), and
-- when the plan returns under the same id, so does the photo. What has been
-- set aside for more than a day is cleared the next time a photo is added.

create table public.plan_photos (
  activity_id uuid not null,
  space_id uuid not null,
  trip_id uuid not null,
  kind text not null default 'photo' check (kind in ('photo', 'ticket')),
  picture bytea not null check (octet_length(picture) between 1 and 307200),
  type text not null check (type in ('image/jpeg', 'image/webp', 'image/png')),
  -- Who put it there. One from an email never replaces one that was added.
  source text not null default 'added' check (source in ('added', 'email')),
  changed_at timestamptz not null default now(),
  -- When it was taken off, or its plan was deleted. Null while it shows.
  left_at timestamptz,
  -- With the space in the key, no household can take up another's plan id.
  primary key (activity_id, space_id, kind),
  foreign key (trip_id, space_id) references public.trips (id, space_id) on delete cascade
);

-- Pictures are compressed already, so squeezing them again is wasted work.
alter table public.plan_photos alter column picture set storage external;

create index plan_photos_trip_idx on public.plan_photos (trip_id, space_id);
create index plan_photos_space_idx on public.plan_photos (space_id);

alter table public.plan_photos enable row level security;
grant select, insert, update, delete on public.plan_photos to anon, authenticated;
revoke truncate, references, trigger on public.plan_photos from anon, authenticated;

-- The household's own, and only for a plan of theirs on that trip.
create policy "space members" on public.plan_photos
  for all to anon, authenticated
  using (space_id = (select private.current_space_id()))
  with check (
    space_id = (select private.current_space_id())
    and exists (
      select 1 from public.activities a
      where a.id = plan_photos.activity_id
        and a.trip_id = plan_photos.trip_id
        and a.space_id = plan_photos.space_id
    )
  );

-- 200 photos to a household. Security definer so it can clear out what was
-- set aside and hold the household's row while it counts, which keeps two
-- photos added at once from both being the last one.
create function private.before_plan_photo() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.picture is distinct from old.picture then
      if new.source = 'email' then
        return null;
      end if;
      new.changed_at := now();
    end if;
    return new;
  end if;

  perform 1 from public.spaces s where s.id = new.space_id for no key update;
  delete from public.plan_photos p
    where p.space_id = new.space_id and p.left_at < now() - interval '1 day';
  if (
    select count(*) from public.plan_photos p
    where p.space_id = new.space_id
      and (p.activity_id, p.kind) <> (new.activity_id, new.kind)
  ) >= 200 then
    raise exception 'There is room for 200 photos. Remove one to add another.'
      using errcode = 'PT409';
  end if;
  return new;
end
$$;

create trigger before_plan_photo
  before insert or update on public.plan_photos
  for each row execute function private.before_plan_photo();

-- A deleted plan sets its photo aside; the same plan put back takes it up.
create function private.follow_plan_photo() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    update public.plan_photos p set left_at = now()
      where p.activity_id = old.id and p.space_id = old.space_id and p.left_at is null;
  else
    update public.plan_photos p set left_at = null
      where p.activity_id = new.id and p.space_id = new.space_id;
  end if;
  return null;
end
$$;

create trigger follow_plan_photo
  after insert or delete on public.activities
  for each row execute function private.follow_plan_photo();

revoke execute on function private.before_plan_photo(), private.follow_plan_photo() from public;
