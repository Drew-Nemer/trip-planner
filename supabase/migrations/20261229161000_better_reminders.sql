-- Better reminders: whose phone it is, a third kind, and a fresh look at
-- trips under way.
--
-- Additive: one column on push_devices, one on a private table, one more word
-- allowed in reminders.kind. The two functions replaced here keep their names
-- and everything they gave before, so the app from before this file goes on
-- working with it.

-- Whose phone it is, so nobody is told to leave for someone else's plan.
-- Null: nobody has said, and it hears about everything.
alter table public.push_devices
  add column person_id uuid,
  add foreign key (person_id, space_id)
    references public.people (id, space_id) on delete set null (person_id);
create index push_devices_person_idx on public.push_devices (person_id, space_id);

-- "ready": time to get dressed, with the look picked for the plan. Off until
-- someone switches it on, since push_devices.kinds starts without it.
alter table public.reminders drop constraint reminders_kind_check;
alter table public.reminders
  add constraint reminders_kind_check check (kind in ('leave', 'evening', 'ready'));

-- Snow on the way moves the time to leave, and a look picked at noon adds a
-- time to get ready, without a plan changing. So every two hours the app is
-- also asked to write the reminders of trips under way again.
alter table private.reminder_batches add column rewrite boolean not null default false;

create function private.trips_to_rewrite() returns table (household text, trip uuid)
language sql stable
set search_path = ''
as $$
  select s.access_key, t.id
  from public.trips t
  join public.spaces s on s.id = t.space_id
  where t.start_date <= current_date + 2
    and t.end_date >= current_date - 1
    and exists (
      select 1 from public.push_devices d
      where d.space_id = t.space_id and d.gone_at is null
    )
  order by t.id
  limit 100
$$;

create or replace function private.wake_for_reminders() returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  home text := (select address from private.app_address);
  look_again boolean := extract(minute from now()) = 0
    and extract(hour from now())::int % 2 = 0
    and exists (select 1 from private.trips_to_rewrite());
  batch uuid;
begin
  if home is null
    or not (look_again or exists (select 1 from private.reminders_due()))
  then
    return;
  end if;
  insert into private.reminder_batches (rewrite) values (look_again)
  returning code into batch;
  perform net.http_post(
    url := home || '/api/reminders/send',
    body := jsonb_build_object('code', batch),
    timeout_milliseconds := 5000
  );
end $$;

-- As before, and also whose phone each one is, and the trips to write again.
create or replace function public.claim_reminders(batch uuid) returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  look_again boolean;
begin
  update private.reminder_batches set used_at = now()
  where code = batch and used_at is null and made_at > now() - interval '2 minutes'
  returning rewrite into look_again;
  if not found then return null; end if;

  update public.reminders r
  set claimed_at = now(), claimed_by = batch, tries = r.tries + 1
  where r.id in (select due.id from private.reminders_due() due order by due.send_at limit 100);

  return jsonb_build_object(
    'address', (select address from private.app_address),
    'reminders', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', r.id,
        'activity', r.activity_id,
        'kind', r.kind,
        'title', r.title,
        'body', r.body,
        'path', '/s/' || s.access_key || r.path,
        'due', r.send_at,
        'useless_after', r.useless_after,
        'devices', (
          select jsonb_agg(jsonb_build_object(
            'id', d.id, 'person', d.person_id,
            'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth))
          from public.push_devices d
          where d.space_id = r.space_id and d.gone_at is null and r.kind = any (d.kinds)
        )))
      from public.reminders r
      join public.spaces s on s.id = r.space_id
      where r.claimed_by = batch
    ), '[]'::jsonb),
    'rewrite', coalesce((
      select jsonb_agg(jsonb_build_object('household', w.household, 'trip', w.trip))
      from private.trips_to_rewrite() w
      where look_again
    ), '[]'::jsonb)
  );
end $$;

revoke execute on function private.trips_to_rewrite() from public, anon, authenticated;
