-- An outfit can have up to three choices, A, B and C: the same look with
-- another jacket, or a different look altogether. It stays one outfit with one
-- row per piece, so a piece shared by the choices is packed and counted once.
-- An outfit can also stand anywhere in a day without a plan.
--
-- Additive: every outfit that exists has one choice, worn as before.

alter table public.outfits
  add column choice_count smallint not null default 1
    check (choice_count between 1 and 3),
  -- The choice picked for the day. Until one is, the first counts.
  add column chosen_choice smallint,
  -- Where in its day an outfit without a plan comes, in minutes after
  -- midnight, on into the small hours. Only for the order: it is never shown
  -- as a time.
  add column day_place real check (day_place >= 0 and day_place < 2880),
  add constraint outfits_chosen_choice_check
    check (chosen_choice between 1 and choice_count);

-- The choices a piece is worn in, 1 for A. Null means every one, however many
-- there are, and is the only way to say so.
alter table public.outfit_items
  add column choices smallint[] check (
    choices is null
    or (
      cardinality(choices) between 1 and 2
      and choices <@ array[1, 2, 3]::smallint[]
    )
  );

-- Saves a change to an outfit's choices in one step, so a lost connection
-- never leaves half of it: how many there are, which is picked, the pieces
-- that changed and the ones that left. It runs as the caller, so row level
-- security applies to every row it touches.
--
-- Returns false, and changes nothing, when the outfit no longer has the number
-- of choices the change was worked out from: someone else changed it first.
create function public.save_outfit_choices(
  for_outfit uuid,
  count_before int,
  new_count int,
  new_chosen int,
  -- [{ "packing_item_id": "…", "choices": [2, 3] }], null for every choice.
  pieces jsonb,
  gone uuid[]
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  outfit public.outfits;
begin
  select * into outfit from public.outfits where id = for_outfit for update;
  if not found then
    raise exception 'No such outfit' using errcode = 'no_data_found';
  end if;
  if outfit.choice_count <> count_before then
    return false;
  end if;

  update public.outfits
    set choice_count = new_count, chosen_choice = new_chosen
    where id = outfit.id;

  delete from public.outfit_items
    where outfit_id = outfit.id and packing_item_id = any (gone);

  insert into public.outfit_items (outfit_id, packing_item_id, space_id, choices)
    select
      outfit.id,
      (piece ->> 'packing_item_id')::uuid,
      outfit.space_id,
      case when jsonb_typeof(piece -> 'choices') = 'array' then
        array(
          select value::smallint
          from jsonb_array_elements_text(piece -> 'choices') as value
        )
      end
    from jsonb_array_elements(pieces) as piece
  on conflict (outfit_id, packing_item_id)
    do update set choices = excluded.choices;

  return true;
end;
$$;

revoke execute on function
  public.save_outfit_choices(uuid, int, int, int, jsonb, uuid[]) from public;
grant execute on function
  public.save_outfit_choices(uuid, int, int, int, jsonb, uuid[])
  to anon, authenticated;
