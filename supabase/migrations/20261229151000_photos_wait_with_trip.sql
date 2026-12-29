-- A deleted trip waits 30 days and can come back. Its photos now wait with it.
--
-- Until now the photos went for good the moment the trip did, because they
-- were tied to the trip. Now they are tied to the household only. Deleting a
-- trip deletes its plans, which sets their photos aside (follow_plan_photo),
-- and a plan that returns under the same id takes its photo up again. That a
-- photo belongs to a plan on that trip is still checked by the "space
-- members" rule on every write.
--
-- No row is changed or removed by this file.

alter table public.plan_photos
  add constraint plan_photos_space_id_fkey
    foreign key (space_id) references public.spaces (id) on delete cascade,
  drop constraint plan_photos_trip_id_space_id_fkey;

-- What was set aside and is past bringing back: a day for a photo of a trip
-- that is still there, 30 days for one of a deleted trip, like the copy the
-- trip comes back from.
create function private.clear_plan_photos(household uuid) returns void
language sql security definer
set search_path = ''
as $$
  delete from public.plan_photos p
  where p.space_id = household
    and p.left_at < now() - interval '1 day'
    and (
      p.left_at < now() - interval '30 days'
      or exists (select 1 from public.trips t where t.id = p.trip_id)
    )
$$;

revoke all on function private.clear_plan_photos(uuid) from public;

-- As before, except that photos of deleted trips do not use up the 200.
create or replace function private.before_plan_photo() returns trigger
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
  perform private.clear_plan_photos(new.space_id);
  if (
    select count(*) from public.plan_photos p
    where p.space_id = new.space_id
      and (p.activity_id, p.kind) <> (new.activity_id, new.kind)
      and exists (select 1 from public.trips t where t.id = p.trip_id)
  ) >= 200 then
    raise exception 'There is room for 200 photos. Remove one to add another.'
      using errcode = 'PT409';
  end if;
  return new;
end
$$;

-- The daily copy clears them too, so that nothing stays longer than promised
-- in a household that adds no more photos.
create function private.after_space_snapshot() returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  perform private.clear_plan_photos(new.space_id);
  return null;
end
$$;

create trigger after_space_snapshot
  after insert on public.space_snapshots
  for each row execute function private.after_space_snapshot();
