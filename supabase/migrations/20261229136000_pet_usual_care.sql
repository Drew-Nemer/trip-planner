-- What usually happens to a pet on a trip, for a trip where nobody has said.
--
-- Additive: empty for every pet there is, which means a sitter, as before.

alter table public.pets
  add column usual_care text check (usual_care in ('sitter', 'along', 'skip'));
