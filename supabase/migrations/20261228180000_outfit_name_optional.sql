-- An outfit no longer needs a name. Without one the app calls it by the plan
-- it is for or by its main pieces. This only loosens: every name that is
-- there stays, and a name that is given still has 1 to 80 characters.
alter table public.outfits alter column name drop not null;
