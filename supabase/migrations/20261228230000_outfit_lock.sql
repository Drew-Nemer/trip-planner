-- A look can be locked once it is ready, so nothing on it is taken off or
-- swapped by accident. This only says that someone closed the lock by hand: a
-- look with everything packed counts as locked without it, and opens again
-- when a piece comes out of the bag.
--
-- Additive: every outfit that exists stays open.

alter table public.outfits
  add column locked boolean not null default false;
