-- The app's two public roles only ever read and write rows. Row level
-- security guards those, but it does not apply to TRUNCATE, so take away
-- everything the app has no use for. Nothing in the app deletes a space.

revoke truncate, references, trigger on all tables in schema public
  from anon, authenticated;
revoke delete on public.spaces from anon, authenticated;

alter default privileges in schema public
  revoke truncate, references, trigger on tables from anon, authenticated;
