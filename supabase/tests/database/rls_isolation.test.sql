-- Two-account RLS isolation proof (roadmap S-14, PRD MS-01 / MS-03).
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(78);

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

insert into public.weight_entries (id, user_id, entry_date, weight_kg)
values
  ('aaaaaaaa-2222-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01', 80.0),
  ('bbbbbbbb-2222-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b', '2026-01-02', 70.0);

insert into public.nausea_days (user_id, day_date)
values
  ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-01-01'),
  ('bbbbbbbb-0000-0000-0000-00000000000b', '2026-01-02');

insert into public.summary_shares (id, user_id, token_hash, lifetime_days)
values
  ('aaaaaaaa-3333-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', repeat('a', 64), 7),
  ('bbbbbbbb-3333-0000-0000-00000000000b', 'bbbbbbbb-0000-0000-0000-00000000000b', repeat('b', 64), 7);
-- A second share of A, ended only by A's own positive control; the first stays active for the
-- update canary at the end.
insert into public.summary_shares (id, user_id, token_hash, lifetime_days)
values ('aaaaaaaa-3334-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a', repeat('d', 64), 7);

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

select is((select count(*)::int from public.weight_entries where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 0,
  'B cannot select A weight entries');
select throws_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-02-01', 75.0)$$, '42501', null,
  'B cannot insert a weight entry as A');
select is(public.rls_test_affected($$update public.weight_entries set weight_kg = 99 where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 0,
  'B update of A weight entry affects 0 rows');
select is(public.rls_test_affected($$update public.weight_entries set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 0,
  'B update of A weight entry setting user_id to B affects 0 rows');
select is(public.rls_test_affected($$delete from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 0,
  'B delete of A weight entry affects 0 rows');

select is((select count(*)::int from public.nausea_days where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 0,
  'B cannot select A nausea days');
select throws_ok(
  $$insert into public.nausea_days (user_id, day_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-02-01')$$, '42501', null,
  'B cannot insert a nausea day as A');
select is(public.rls_test_affected($$delete from public.nausea_days where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$), 0,
  'B delete of A nausea day affects 0 rows');

select is((select count(*)::int from public.summary_shares where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 0,
  'B cannot select A shares');
select throws_ok(
  $$insert into public.summary_shares (user_id, token_hash, lifetime_days) values ('aaaaaaaa-0000-0000-0000-00000000000a', repeat('e', 64), 7)$$, '42501', null,
  'B cannot insert a share as A');
select is(public.rls_test_affected($$update public.summary_shares set revoked_at = now() where id = 'aaaaaaaa-3333-0000-0000-00000000000a'$$), 0,
  'B ending A share affects 0 rows');
-- Column privilege is checked before any row: B has no update right on lifetime_days at all.
select throws_ok(
  $$update public.summary_shares set lifetime_days = 1 where id = 'aaaaaaaa-3333-0000-0000-00000000000a'$$, '42501', null,
  'B cannot change lifetime_days of A share (column privilege)');
-- The filtered updates above are also blocked by summary_shares_select_own, so they do not prove
-- the update policy alone. With no WHERE and no RETURNING the statement reads no column, so only
-- summary_shares_update_own decides: B may end exactly its own share, never A's (checked as
-- superuser below: 'A share still active after B attacks').
select is(public.rls_test_affected($$update public.summary_shares set revoked_at = now()$$), 1,
  'B unfiltered update ends only B own share (update policy using clause)');
select is(public.rls_test_affected($$delete from public.summary_shares where id = 'aaaaaaaa-3333-0000-0000-00000000000a'$$), 0,
  'B delete of A share affects 0 rows');

select is((select array_agg(id) from public.profiles), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered profiles select returns only B row');
select is((select array_agg(user_id) from public.doses), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered doses select returns only B row');
select is((select array_agg(user_id) from public.weight_entries), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered weight entries select returns only B row');

select is((select array_agg(user_id) from public.nausea_days), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered nausea days select returns only B row');
select is((select array_agg(user_id) from public.summary_shares), array['bbbbbbbb-0000-0000-0000-00000000000b']::uuid[],
  'B unfiltered summary shares select returns only B row');

-- ===== As owner/superuser: A data unchanged =====
reset role;

select is((select lifetime_days from public.summary_shares where id = 'aaaaaaaa-3333-0000-0000-00000000000a'), 7::smallint,
  'A share unchanged after B attacks');
select is((select revoked_at from public.summary_shares where id = 'aaaaaaaa-3333-0000-0000-00000000000a'), null,
  'A share still active after B attacks');

select is((select count(*)::int from public.nausea_days where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'A nausea day still exists after B attacks');

select is((select weight from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 80::numeric,
  'A profile weight unchanged after B attacks');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'A profile still exists after B attacks');
select is((select dose_date from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), '2026-01-01'::date,
  'A dose date unchanged after B attacks');
select is((select count(*)::int from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), 1,
  'A dose still exists after B attacks');
select is((select weight_kg from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'), 80.0::numeric,
  'A weight entry unchanged after B attacks');
select is((select count(*)::int from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'), 1,
  'A weight entry still exists after B attacks');

-- ===== Positive control: A sees exactly own rows =====
select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is((select array_agg(id) from public.profiles), array['aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees own profile (and only it)');
select is((select array_agg(user_id) from public.doses), array['aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees exactly own dose');
select is((select array_agg(user_id) from public.weight_entries), array['aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees exactly own weight entry');

select is((select array_agg(user_id) from public.nausea_days), array['aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees exactly own nausea day');
select is((select array_agg(user_id) from public.summary_shares),
  array['aaaaaaaa-0000-0000-0000-00000000000a', 'aaaaaaaa-0000-0000-0000-00000000000a']::uuid[],
  'A sees exactly own two shares');
-- Ending a link is an update of revoked_at by its owner (positive control: the 0-row results for B
-- above are due to ownership); nothing else is updatable.
select is(public.rls_test_affected($$update public.summary_shares set revoked_at = now() where id = 'aaaaaaaa-3334-0000-0000-00000000000a'$$), 1,
  'A ends own share (1 row)');
select throws_ok(
  $$update public.summary_shares set lifetime_days = 1 where id = 'aaaaaaaa-3333-0000-0000-00000000000a'$$, '42501', null,
  'A cannot change lifetime_days of own share (column privilege)');
-- There is no delete policy; ending a link is an update of revoked_at, never a delete.
select is(public.rls_test_affected($$delete from public.summary_shares where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$), 0,
  'A delete of own share affects 0 rows (no delete policy)');
-- There is no update policy: even the owner changes 0 rows (a day is saved or cleared, never edited).
select is(public.rls_test_affected($$update public.nausea_days set day_date = '2026-01-05' where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'$$), 0,
  'A update of own nausea day affects 0 rows (no update policy)');

-- Positive control: the 0-row results above are due to ownership, not a missing update policy.
select is(public.rls_test_affected($$update public.doses set dose_date = '2026-01-05' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 1,
  'A update of own dose affects 1 row');
select throws_ok(
  $$update public.doses set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$, '42501', null,
  'A cannot hand own dose to B (WITH CHECK)');

select is(public.rls_test_affected($$update public.weight_entries set weight_kg = 81.5 where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 1,
  'A update of own weight entry affects 1 row');
-- Not proof of the WITH CHECK clause alone: weight_entries_select_own also rejects the moved row.
-- The with-check canary below isolates the clause.
select throws_ok(
  $$update public.weight_entries set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$, '42501', null,
  'A cannot hand own weight entry to B (blocked by WITH CHECK and by the select policy)');

reset role;
select is((select revoked_at is not null from public.summary_shares where id = 'aaaaaaaa-3334-0000-0000-00000000000a'), true,
  'A own share is ended after A ended it');
select is((select user_id from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'A weight entry still belongs to A after the re-assignment attempt');
select is((select user_id from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'A dose still belongs to A after the re-assignment attempt');

-- ===== anon sees nothing =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is((select count(*)::int from public.profiles), 0, 'anon sees no profiles');
select is((select count(*)::int from public.doses), 0, 'anon sees no doses');
select is((select count(*)::int from public.weight_entries), 0, 'anon sees no weight entries');
select is((select count(*)::int from public.nausea_days), 0, 'anon sees no nausea days');
select is((select count(*)::int from public.summary_shares), 0, 'anon sees no summary shares');

-- ===== Canary: a permissive WITH CHECK lets an owner hand a dose to another account =====
-- Created before rls_isolation_canary_doses_update exists (that one also has WITH CHECK (true)
-- and would make this assertion pass vacuously). Postgres also applies the SELECT policies to the
-- new row of an UPDATE, so a temporary open select policy is needed to isolate the WITH CHECK.
reset role;
create policy rls_isolation_canary_doses_update_check_select on public.doses
  for select to authenticated using (true);
create policy rls_isolation_canary_doses_update_check on public.doses
  for update to authenticated using (auth.uid() = user_id) with check (true);
create policy rls_isolation_canary_weights_update_check_select on public.weight_entries
  for select to authenticated using (true);
create policy rls_isolation_canary_weights_update_check on public.weight_entries
  for update to authenticated using (auth.uid() = user_id) with check (true);

select set_config('request.jwt.claims', '{"sub":"aaaaaaaa-0000-0000-0000-00000000000a","role":"authenticated"}', true);
set local role authenticated;

select is(public.rls_test_affected($$update public.doses set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 1,
  'canary: permissive WITH CHECK lets A hand own dose to B');
select is(public.rls_test_affected($$update public.weight_entries set user_id = 'bbbbbbbb-0000-0000-0000-00000000000b' where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 1,
  'canary: permissive WITH CHECK lets A hand own weight entry to B');

reset role;
update public.doses set user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' where id = 'aaaaaaaa-1111-0000-0000-00000000000a';
drop policy rls_isolation_canary_doses_update_check on public.doses;
drop policy rls_isolation_canary_doses_update_check_select on public.doses;
update public.weight_entries set user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' where id = 'aaaaaaaa-2222-0000-0000-00000000000a';
drop policy rls_isolation_canary_weights_update_check on public.weight_entries;
drop policy rls_isolation_canary_weights_update_check_select on public.weight_entries;
select is((select user_id from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'canary cleanup: A dose ownership restored');
select is((select user_id from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'), 'aaaaaaaa-0000-0000-0000-00000000000a'::uuid,
  'canary cleanup: A weight entry ownership restored');

-- ===== Canaries: deliberately open policies must turn the detectors red =====
create policy rls_isolation_canary_doses_select on public.doses
  for select to authenticated using (true);
create policy rls_isolation_canary_profiles_select on public.profiles
  for select to authenticated using (true);
create policy rls_isolation_canary_doses_update on public.doses
  for update to authenticated using (true) with check (true);
create policy rls_isolation_canary_weights_select on public.weight_entries
  for select to authenticated using (true);
create policy rls_isolation_canary_weights_update on public.weight_entries
  for update to authenticated using (true) with check (true);
create policy rls_isolation_canary_weights_insert on public.weight_entries
  for insert to authenticated with check (true);
create policy rls_isolation_canary_weights_delete on public.weight_entries
  for delete to authenticated using (true);
create policy rls_isolation_canary_nausea_select on public.nausea_days
  for select to authenticated using (true);

select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*)::int from public.doses where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'canary: open select policy on doses makes A dose visible to B');
select is((select count(*)::int from public.profiles where id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'canary: open select policy on profiles makes A profile visible to B');
select is(public.rls_test_affected($$update public.doses set dose_date = '2026-03-03' where id = 'aaaaaaaa-1111-0000-0000-00000000000a'$$), 1,
  'canary: open update policy on doses lets B change 1 row');
select is((select count(*)::int from public.weight_entries where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'canary: open select policy on weight entries makes A entry visible to B');
select is(public.rls_test_affected($$update public.weight_entries set weight_kg = 99 where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 1,
  'canary: open update policy on weight entries lets B change 1 row');

reset role;
select is((select dose_date from public.doses where id = 'aaaaaaaa-1111-0000-0000-00000000000a'), '2026-03-03'::date,
  'canary: A dose actually changed by B');
select is((select weight_kg from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'), 99.0::numeric,
  'canary: A weight entry actually changed by B');

-- Nausea days: select canary (open select policy created above).
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*)::int from public.nausea_days where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 1,
  'canary: open select policy on nausea days makes A day visible to B');
reset role;

-- Nausea insert canary: only the insert policy is opened (select stays owner-only, so the
-- row is checked purely by the insert WITH CHECK).
drop policy rls_isolation_canary_nausea_select on public.nausea_days;
create policy rls_isolation_canary_nausea_insert on public.nausea_days
  for insert to authenticated with check (true);
set local role authenticated;
select lives_ok(
  $$insert into public.nausea_days (user_id, day_date) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-02-02')$$,
  'canary: open insert policy on nausea days lets B insert a day as A');
reset role;
drop policy rls_isolation_canary_nausea_insert on public.nausea_days;

-- Nausea delete canary: DELETE ... WHERE reads the row, so the select policy must be open as
-- well; the assertion proves the delete clause only together with an open select (the
-- owner-only delete policy is the one being replaced by an open one here).
create policy rls_isolation_canary_nausea_select on public.nausea_days
  for select to authenticated using (true);
create policy rls_isolation_canary_nausea_delete on public.nausea_days
  for delete to authenticated using (true);
set local role authenticated;
select is(public.rls_test_affected($$delete from public.nausea_days where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' and day_date = '2026-01-01'$$), 1,
  'canary: open delete policy on nausea days lets B delete 1 row');
reset role;

-- Insert and delete clauses: each canary opens only its own policy (the select canary above
-- is not needed for either statement).
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into public.weight_entries (user_id, entry_date, weight_kg) values ('aaaaaaaa-0000-0000-0000-00000000000a', '2026-02-02', 75.0)$$,
  'canary: open insert policy on weight entries lets B insert a row as A');
select is(public.rls_test_affected($$delete from public.weight_entries where id = 'aaaaaaaa-2222-0000-0000-00000000000a'$$), 1,
  'canary: open delete policy on weight entries lets B delete 1 row');
reset role;

-- Share canaries: each opens only its own policy.
create policy rls_isolation_canary_shares_select on public.summary_shares
  for select to authenticated using (true);
set local role authenticated;
select is((select count(*)::int from public.summary_shares where user_id = 'aaaaaaaa-0000-0000-0000-00000000000a'), 2,
  'canary: open select policy on summary shares makes A shares visible to B');
reset role;
drop policy rls_isolation_canary_shares_select on public.summary_shares;

-- Only the insert policy is opened (select stays owner-only); no RETURNING, so the row is checked
-- purely by the insert WITH CHECK.
create policy rls_isolation_canary_shares_insert on public.summary_shares
  for insert to authenticated with check (true);
set local role authenticated;
select lives_ok(
  $$insert into public.summary_shares (user_id, token_hash, lifetime_days) values ('aaaaaaaa-0000-0000-0000-00000000000a', repeat('f', 64), 7)$$,
  'canary: open insert policy on summary shares lets B insert a share as A');
reset role;
drop policy rls_isolation_canary_shares_insert on public.summary_shares;

-- Update canary: an open update policy lets B end A's link. The statement has no WHERE and no
-- RETURNING, so it reads no column and only the update policy applies (with a WHERE, the owner-only
-- select policy would block B as well and the canary would stay green for the wrong reason). The
-- already-ended 3334 share was stamped with this transaction's now(), so B's value equals the
-- stored one and the revoke trigger does not raise.
create policy rls_isolation_canary_shares_update on public.summary_shares
  for update to authenticated using (true) with check (true);
select set_config('request.jwt.claims', '{"sub":"bbbbbbbb-0000-0000-0000-00000000000b","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$update public.summary_shares set revoked_at = now()$$,
  'canary: open update policy on summary shares lets B end links');
reset role;
drop policy rls_isolation_canary_shares_update on public.summary_shares;
select is((select revoked_at is not null from public.summary_shares where id = 'aaaaaaaa-3333-0000-0000-00000000000a'), true,
  'canary: A share was actually ended by B (proves summary_shares_update_own using)');

select * from finish();
rollback;
