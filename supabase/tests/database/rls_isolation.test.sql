-- Two-account RLS isolation proof (roadmap S-14, PRD MS-01 / MS-03).
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(28);

-- Helper (rolled back with the transaction): rows affected by a DML statement.
create function public.rls_test_affected(stmt text)
returns int
language plpgsql
as $$
declare
  n int;
begin
  execute stmt;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Setup as superuser: two accounts (profiles come from the on_auth_user_created trigger).
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-a@example.test', now(), now()),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'rls-b@example.test', now(), now());

update public.profiles set weight = 80 where id = 'aaaaaaaa-0000-0000-0000-00000000000a';

insert into public.doses (id, user_id, drug, dose_date)
values
  ('aaaaaaaa-1111-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-01-01'),
  ('bbbbbbbb-1111-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b', 'ozempic', '2026-01-02');

select diag('Tapering has no table: its isolation is covered only through doses.');

-- ===== As B: attack A's rows =====
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 0,
  'B cannot select A profile');
select throws_ok(
  $$insert into public.profiles (id) values ('aaaaaaaa-0000-0000-0000-00000000000a')$$, '42501', null,
  'B cannot insert a profile as A');
select is(public.rls_test_affected($$update public.profiles set weight = 1 where id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$), 0,
  'B update of A profile affects 0 rows');
select is(public.rls_test_affected($$delete from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$), 0,
  'B delete of A profile affects 0 rows');

select is((select count(*)::int from public.doses where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 0,
  'B cannot select A doses');
select throws_ok(
  $$insert into public.doses (user_id, drug, dose_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'ozempic', '2026-02-01')$$, '42501', null,
  'B cannot insert a dose as A');
select is(public.rls_test_affected($$update public.doses set dose_date = '2026-03-03' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 0,
  'B update of A dose affects 0 rows');
select is(public.rls_test_affected($$update public.doses set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 0,
  'B update of A dose setting user_id to B affects 0 rows');
select is(public.rls_test_affected($$delete from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 0,
  'B delete of A dose affects 0 rows');

select is((select array_agg(id) from public.profiles), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered profiles select returns only B row');
select is((select array_agg(user_id) from public.doses), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered doses select returns only B row');

-- ===== As owner/superuser: A data unchanged =====
reset role;

select is((select weight from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 80::numeric,
  'A profile weight unchanged after B attacks');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'A profile still exists after B attacks');
select is((select dose_date from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), '2026-01-01'::date,
  'A dose date unchanged after B attacks');
select is((select count(*)::int from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), 1,
  'A dose still exists after B attacks');

-- ===== Positive control: A sees exactly own rows =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select array_agg(id) from public.profiles), array['aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees own profile (and only it)');
select is((select array_agg(user_id) from public.doses), array['aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees exactly own dose');

-- Positive control: the 0-row results above are due to ownership, not a missing update policy.
select is(public.rls_test_affected($$update public.doses set dose_date = '2026-01-05' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 1,
  'A update of own dose affects 1 row');
select throws_ok(
  $$update public.doses set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$, '42501', null,
  'A cannot hand own dose to B (WITH CHECK)');

reset role;
select is((select user_id from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'A dose still belongs to A after the re-assignment attempt');

-- ===== anon sees nothing =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.profiles), 0, 'anon sees no profiles');
select is((select count(*)::int from public.doses), 0, 'anon sees no doses');

-- ===== Canary: a permissive WITH CHECK lets an owner hand a dose to another account =====
-- Created before rls_isolation_canary_doses_update exists (that one also has WITH CHECK (true)
-- and would make this assertion pass vacuously). Postgres also applies the SELECT policies to the
-- new row of an UPDATE, so a temporary open select policy is needed to isolate the WITH CHECK.
reset role;
create policy rls_isolation_canary_doses_update_check_select on public.doses
  for select to authenticated using (true);
create policy rls_isolation_canary_doses_update_check on public.doses
  for update to authenticated using (auth.uid() = user_id) with check (true);

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is(public.rls_test_affected($$update public.doses set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 1,
  'canary: permissive WITH CHECK lets A hand own dose to B');

reset role;
update public.doses set user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' where id = 'aaaaaaaa-1111-0000-0000-00000000000a';
drop policy rls_isolation_canary_doses_update_check on public.doses;
drop policy rls_isolation_canary_doses_update_check_select on public.doses;
select is((select user_id from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'canary cleanup: A dose ownership restored');

-- ===== Canaries: deliberately open policies must turn the detectors red =====
create policy rls_isolation_canary_doses_select on public.doses
  for select to authenticated using (true);
create policy rls_isolation_canary_profiles_select on public.profiles
  for select to authenticated using (true);
create policy rls_isolation_canary_doses_update on public.doses
  for update to authenticated using (true) with check (true);

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.doses where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'canary: open select policy on doses makes A dose visible to B');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'canary: open select policy on profiles makes A profile visible to B');
select is(public.rls_test_affected($$update public.doses set dose_date = '2026-03-03' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 1,
  'canary: open update policy on doses lets B change 1 row');

reset role;
select is((select dose_date from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), '2026-03-03'::date,
  'canary: A dose actually changed by B');

select * from finish();
rollback;
