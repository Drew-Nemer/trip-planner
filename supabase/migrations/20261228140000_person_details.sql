-- Two optional details about a person, kept on their profile. Neither is
-- ever required, and a person without them works exactly as before.
--
-- The year of birth is kept instead of an age, because an age typed today
-- is wrong by next winter. Sex is one of a short list or left empty.

alter table public.people
  add column birth_year smallint
    check (birth_year between 1900 and 2100),
  add column sex text
    check (sex in ('female', 'male', 'other'));
