-- Dose duplicate guard proof (roadmap S-27, PRD MS-02 / FR-003).
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(22);

insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dup-a@example.test', now(), now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'dup-b@example.test', now(), now());

-- ===== As A =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select lives_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-01-01')$$,
  'A can save the first ozempic dose for a date');
select throws_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-01-01')$$,
  '23505', 'doses_same_drug_date',
  'A cannot save the same drug on the same date twice');
select lives_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'mounjaro', '2026-01-01')$$,
  'A can save a different drug on the same date');
select lives_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-01-02')$$,
  'A can save the same drug on a different date');

-- ===== As B =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);

select lives_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'ozempic', '2026-01-01')$$,
  'B can save the same drug and date as A (rule is per account)');
select throws_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-01-01')$$,
  '42501', null,
  'B inserting as A gets an RLS error, not a duplicate error that would leak A data');

-- ===== Legacy duplicates (superuser, trigger disabled for setup) =====
reset role;
alter table public.doses disable trigger doses_refuse_duplicate;
insert into public.doses (id, user_id, drug, dose_date)
values
  ('aaaaaaaa-2222-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'wegovy', '2026-02-01'),
  ('aaaaaaaa-2222-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'wegovy', '2026-02-01');
alter table public.doses enable trigger doses_refuse_duplicate;

select is((select count(*)::int from public.doses where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'wegovy' and dose_date = '2026-02-01'), 2,
  'pre-existing duplicate rows stay in place');

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'wegovy', '2026-02-01')$$,
  '23505', 'doses_same_drug_date',
  'a further identical insert on a legacy duplicate key is refused');
select lives_ok(
  $$delete from public.doses where id = 'aaaaaaaa-2222-0000-0000-000000000001'$$,
  'A can still delete one legacy duplicate');
select is((select count(*)::int from public.doses where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'wegovy' and dose_date = '2026-02-01'), 1,
  'one legacy row remains after deleting the other');

-- ===== Update path as superuser =====
reset role;
select lives_ok(
  $$update public.doses set dose_date = '2026-02-01' where id = 'aaaaaaaa-2222-0000-0000-000000000002'$$,
  'an update that keeps the key of a legacy duplicate is allowed');
select throws_ok(
  $$update public.doses set dose_date = '2026-01-01' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'ozempic' and dose_date = '2026-01-02'$$,
  '23505', 'doses_same_drug_date',
  'moving a dose onto another row key is refused');
select lives_ok(
  $$update public.doses set created_at = now() where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'ozempic' and dose_date = '2026-01-01'$$,
  'updating a column outside the rule is allowed');

-- ===== Update path as A (authenticated, through the doses_update_own policy) =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select throws_ok(
  $$update public.doses set dose_date = '2026-01-01' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'ozempic' and dose_date = '2026-01-02'$$,
  '23505', 'doses_same_drug_date',
  'A moving a dose onto another own drug+date is refused');
select throws_ok(
  $$update public.doses set drug = 'ozempic' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'mounjaro' and dose_date = '2026-01-01'$$,
  '23505', 'doses_same_drug_date',
  'A changing drug onto an existing key is refused');
select lives_ok(
  $$update public.doses set drug = 'ozempic', dose_date = '2026-01-02' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'ozempic' and dose_date = '2026-01-02'$$,
  'A update that keeps drug and date is allowed');
select lives_ok(
  $$update public.doses set drug = 'wegovy' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and drug = 'mounjaro' and dose_date = '2026-01-01'$$,
  'A changing drug to one with no row on that date is allowed');

-- Latest-dose ordering after an edit (the dashboard query).
insert into public.doses (id, user_id, drug, dose_date)
values
  ('aaaaaaaa-3333-0000-0000-000000000001', 'aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-03-01'),
  ('aaaaaaaa-3333-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-00000000000a', 'mounjaro', '2026-03-08');
select is((select id from public.doses order by dose_date desc, created_at desc limit 1), 'aaaaaaaa-3333-0000-0000-000000000002'::uuid,
  'before the edit the mounjaro dose is the latest');
update public.doses set dose_date = '2026-02-20' where id = 'aaaaaaaa-3333-0000-0000-000000000002';
select is((select id from public.doses order by dose_date desc, created_at desc limit 1), 'aaaaaaaa-3333-0000-0000-000000000001'::uuid,
  'after moving mounjaro to an earlier date the ozempic dose is the latest');
-- Older dose (mounjaro, now 2026-02-20) edited: onto the latest's key is refused by the S-27 trigger.
select throws_ok(
  $$update public.doses set drug = 'ozempic', dose_date = '2026-03-01' where id = 'aaaaaaaa-3333-0000-0000-000000000002'$$,
  '23505', 'doses_same_drug_date',
  'A moving an older dose onto the latest dose key is refused');
update public.doses set dose_date = '2026-03-05' where id = 'aaaaaaaa-3333-0000-0000-000000000002';
select is((select id from public.doses order by dose_date desc, created_at desc limit 1), 'aaaaaaaa-3333-0000-0000-000000000002'::uuid,
  'after moving the older mounjaro dose to a newer date it is the latest');

reset role;

-- ===== Canary: the detector can fail =====
drop trigger doses_refuse_duplicate on public.doses;
select lives_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-01-01')$$,
  'canary: without the trigger the duplicate insert succeeds');

select * from finish();
rollback;
