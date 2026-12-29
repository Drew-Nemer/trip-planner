-- Who goes to a plan, ideas that have no day yet, plans that have an order
-- but no time, where a train arrives, and what a skipped plan was before.
--
-- Additive: every column is empty or false for every plan there is, which
-- means what it means today. The existing access rules on the table cover
-- the new columns, and backups take the table whole.

alter table public.activities
  -- The people who go, or null for everyone, which is the usual answer.
  -- A person who has since been deleted is ignored when it is read.
  add column goers uuid[]
    check (cardinality(goers) between 1 and 20),
  -- An idea on the shelf above the days. It still has a `day`, because one is
  -- required, but nothing shows it there until it is placed.
  add column on_shelf boolean not null default false,
  -- Where a plan with no time stands among the others, in minutes after
  -- midnight. It only sorts: it is never shown as a time, and a real start
  -- time always wins.
  add column place_at smallint
    check (place_at between 0 and 1439),
  -- Where a journey ends, when `location` is where it leaves from.
  add column arrives_at text
    check (length(arrives_at) between 1 and 300),
  -- What a skipped plan was, so "I did go" brings back a booked one as booked.
  add column skipped_from text
    check (skipped_from in ('idea', 'planned', 'booked', 'done'));
