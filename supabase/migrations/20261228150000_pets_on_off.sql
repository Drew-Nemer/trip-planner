-- Pet care can be switched off without losing anything.
--
-- A household that has no pets, or does not want the app to think about
-- them, switches pets off once: nothing about pets shows on any trip, and
-- every pet, list and note is kept for when it is switched back on.
-- A trip can leave pets out the same way, for a trip where nobody needs
-- looking after. Both start on, so nothing changes until someone flips a
-- switch.

alter table public.spaces
  add column pets_on boolean not null default true;

alter table public.trips
  add column pets_on boolean not null default true;
