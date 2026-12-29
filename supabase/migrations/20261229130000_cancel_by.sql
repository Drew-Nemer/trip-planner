-- Until when a booking can still be cancelled for free.
--
-- Two columns, because many places give a day and no hour. The hour means
-- nothing without the day.
--
-- Additive: every plan there is has neither. The existing access rules on the
-- table cover the new columns.

alter table public.activities
  add column cancel_day date,
  add column cancel_time time;
