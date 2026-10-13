-- Roadmap S-38 (nausea-day-log): the calendar days a user reported nausea.
-- A row means "nausea on that day", no row means none. Visible and changeable
-- only by its owner, deleted with the account. Insert and delete only: a day is
-- saved or cleared, never edited, so there is no update policy.
-- The primary key index also serves the "today" lookup.

create table public.nausea_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day_date date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day_date)
);

alter table public.nausea_days enable row level security;

create policy "nausea_days_select_own" on public.nausea_days
  for select to authenticated
  using (auth.uid() = user_id);

create policy "nausea_days_insert_own" on public.nausea_days
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "nausea_days_delete_own" on public.nausea_days
  for delete to authenticated
  using (auth.uid() = user_id);
