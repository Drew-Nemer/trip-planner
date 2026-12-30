-- Signing in with Google.
--
-- The household's private link stays the only thing that opens a space, and
-- none of the rules before this file change. An account is a keyring: it
-- remembers which spaces a signed-in person has opened with their link, so
-- they can get back in from any device without it.
--
-- Saving a space to an account takes both at once: a signed-in session and
-- the space's key. Signing in alone opens nothing.

create table public.space_accounts (
  space_id uuid not null references public.spaces (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Shown to the household, so everyone can see which accounts open it.
  email text not null default (auth.jwt() ->> 'email') check (length(email) between 3 and 320),
  created_at timestamptz not null default now(),
  primary key (space_id, user_id)
);

create index space_accounts_user_idx on public.space_accounts (user_id);

alter table public.space_accounts enable row level security;

-- A row is never edited: it is added, and later removed.
revoke all on public.space_accounts from anon, authenticated;
grant select, delete on public.space_accounts to anon, authenticated;
grant insert on public.space_accounts to authenticated;

-- Security definer so the rule on spaces below can ask "which spaces has
-- this person saved?" without reading space_accounts through its own rules,
-- which look spaces up in turn.
create function private.account_space_ids() returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select a.space_id from public.space_accounts a where a.user_id = (select auth.uid())
$$;

revoke execute on function private.account_space_ids() from public;
grant execute on function private.account_space_ids() to authenticated;

create policy "save a space you hold the key to" on public.space_accounts
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and space_id = (select private.current_space_id())
    and email = (select auth.jwt() ->> 'email')
  );

-- The household sees and removes the accounts saved to it; a signed-in
-- person sees and removes their own.
create policy "the household and the account itself read" on public.space_accounts
  for select to anon, authenticated
  using (
    space_id = (select private.current_space_id())
    or user_id = (select auth.uid())
  );
create policy "the household and the account itself remove" on public.space_accounts
  for delete to anon, authenticated
  using (
    space_id = (select private.current_space_id())
    or user_id = (select auth.uid())
  );

-- How a signed-in person gets back in: they can read the spaces saved to
-- their own account, key included, and no others.
create policy "read spaces saved to your account" on public.spaces
  for select to authenticated
  using (id in (select private.account_space_ids()));
