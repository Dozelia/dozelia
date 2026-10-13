-- Nausea days uniqueness proof (change nausea-day-log).
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(6);

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nd-a@example.test', now(), now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'nd-b@example.test', now(), now());

-- ===== As A =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

-- Guards only: the first nausea day for a date is accepted.
select lives_ok(
  $$insert into public.nausea_days (user_id, day_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01')$$,
  'A can save the first nausea day for a date');
-- Guards only: primary key (user_id, day_date) for one account.
select throws_ok(
  $$insert into public.nausea_days (user_id, day_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01')$$,
  '23505', 'duplicate key value violates unique constraint "nausea_days_pkey"',
  'A cannot hold two nausea rows for the same date');
-- Guards only: the route's ignore-duplicates upsert leaves exactly one row.
insert into public.nausea_days (user_id, day_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01')
  on conflict (user_id, day_date) do nothing;
select is((select count(*)::int from public.nausea_days where day_date = '2026-01-01'), 1,
  'a repeated save with ignore-duplicates leaves exactly one row');

-- ===== As B =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);

-- Guards only: the key includes user_id, so it is per account.
select lives_ok(
  $$insert into public.nausea_days (user_id, day_date) values ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-01-01')$$,
  'B can save a nausea day on the same date as A (rule is per account)');

reset role;

-- ===== Canary: the detector can fail =====
-- Guards only: the primary key; without it the duplicate insert succeeds.
alter table public.nausea_days drop constraint nausea_days_pkey;
select lives_ok(
  $$insert into public.nausea_days (user_id, day_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01')$$,
  'canary: without the primary key the duplicate insert succeeds');
select is((select count(*)::int from public.nausea_days where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 2,
  'canary: A then holds two rows for the date');

select * from finish();
rollback;
