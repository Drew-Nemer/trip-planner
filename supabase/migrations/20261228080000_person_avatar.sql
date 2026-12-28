-- How a person's figure is drawn: { skin, build, hair: { style, color } },
-- every part optional. Kept as one JSON value because the drawing code owns
-- its shape and nothing is searched by it.
alter table public.people
  add column avatar jsonb
    check (avatar is null or jsonb_typeof(avatar) = 'object');
