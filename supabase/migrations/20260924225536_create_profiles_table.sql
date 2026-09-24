create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  weight numeric(5, 2),
  goal_weight numeric(5, 2),
  dietary_exclusions text[] not null default '{}'::text[],
  constraint dietary_exclusions_allowed_values check (
    dietary_exclusions <@ array['lactose_intolerance', 'vegetarian', 'vegan']::text[]
  )
);

-- Backfill: idempotent no-op if no auth.users rows predate this migration,
-- closes the gap if a hosted project already has signups from earlier testing.
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (auth.uid() = id);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
