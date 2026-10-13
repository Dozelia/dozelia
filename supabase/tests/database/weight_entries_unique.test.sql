-- Weight entries uniqueness and range proof (change weight-log).
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(8);

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wt-a@example.test', now(), now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'wt-b@example.test', now(), now());

-- ===== As A =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

-- Guards only: the first entry for a date is accepted.
select lives_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01', 80.5)$$,
  'A can save the first weight entry for a date');
-- Guards only: unique (user_id, entry_date) for one account.
select throws_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01', 81.0)$$,
  '23505', 'duplicate key value violates unique constraint "weight_entries_user_date_key"',
  'A cannot hold two weight entries on the same date');

-- ===== As B =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);

-- Guards only: the uniqueness key includes user_id, so it is per account.
select lives_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-01-01', 70.0)$$,
  'B can save an entry on the same date as A (rule is per account)');

-- ===== Weight range check (30-300 kg), as B on distinct dates =====
-- Guards only: the lower bound of weight_entries_weight_kg_check.
select throws_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-02-01', 29.9)$$,
  '23514', 'new row for relation "weight_entries" violates check constraint "weight_entries_weight_kg_check"',
  'a weight of 29.9 kg is rejected');
-- Guards only: the upper bound of weight_entries_weight_kg_check.
select throws_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-02-02', 300.1)$$,
  '23514', 'new row for relation "weight_entries" violates check constraint "weight_entries_weight_kg_check"',
  'a weight of 300.1 kg is rejected');
-- Guards only: the lower bound is inclusive.
select lives_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-02-03', 30)$$,
  'a weight of 30 kg is accepted');
-- Guards only: the upper bound is inclusive.
select lives_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-02-04', 300)$$,
  'a weight of 300 kg is accepted');

reset role;

-- ===== Canary: the detector can fail =====
-- Guards only: the unique constraint; without it the duplicate insert succeeds.
alter table public.weight_entries drop constraint weight_entries_user_date_key;
select lives_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01', 81.0)$$,
  'canary: without the unique constraint the duplicate insert succeeds');

select * from finish();
rollback;
