-- Roadmap weight-and-symptom-log (weight-log): one body weight per user per
-- calendar date, visible and changeable only by its owner, deleted with the
-- account. The unique constraint's index also serves the
-- "user_id, entry_date desc" list query.
--
-- The 30-300 kg range in the check mirrors WeightKgSchema in
-- src/lib/services/weights.ts: change both together.

create table public.weight_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  entry_date date not null,
  weight_kg numeric(4, 1) not null check (weight_kg between 30 and 300),
  created_at timestamptz not null default now(),
  constraint weight_entries_user_date_key unique (user_id, entry_date)
);

alter table public.weight_entries enable row level security;

create policy "weight_entries_select_own" on public.weight_entries
  for select to authenticated
  using (auth.uid() = user_id);

create policy "weight_entries_insert_own" on public.weight_entries
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "weight_entries_update_own" on public.weight_entries
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "weight_entries_delete_own" on public.weight_entries
  for delete to authenticated
  using (auth.uid() = user_id);
