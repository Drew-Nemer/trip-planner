-- "This is me": which person of the household a saved Google account is, so
-- signing in on a new device can put that person's things first.
--
-- It decides what is shown first and nothing else. The private link still
-- opens the whole household, whoever holds it.

alter table public.space_accounts
  add column person_id uuid,
  add constraint space_accounts_person_fkey
    foreign key (person_id, space_id) references public.people (id, space_id)
    on delete set null (person_id);

create index space_accounts_person_idx on public.space_accounts (person_id, space_id);

-- The one part of a saved row that can change, and only by the account itself.
grant update (person_id) on public.space_accounts to authenticated;
create policy "the account itself says which person it is" on public.space_accounts
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
