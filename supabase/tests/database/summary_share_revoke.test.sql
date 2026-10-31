-- Summary share revoke proof (roadmap S-45): an ended link stops working, the database owns the
-- revocation time, and the owner can change nothing on a share except ending it.
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(31);

-- Helper (rolled back with the transaction): rows affected by a DML statement.
create function public.revoke_test_affected(stmt text)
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

-- Setup as superuser: account A with a dose and two shares, account B with one share.
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('a1a1a1a1-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'revoke-a@example.test', now(), now()),
  ('b2b2b2b2-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'revoke-b@example.test', now(), now());

insert into public.doses (id, user_id, drug, dose_date)
values ('a1a1a1a1-1111-0000-0000-0000000000a1', 'a1a1a1a1-0000-0000-0000-0000000000a1', 'ozempic', '2026-01-01');

insert into public.summary_shares (id, user_id, token_hash, lifetime_days)
values
  ('a1a1a1a1-3331-0000-0000-0000000000a1', 'a1a1a1a1-0000-0000-0000-0000000000a1', encode(extensions.digest('share-a-one', 'sha256'), 'hex'), 7),
  ('a1a1a1a1-3332-0000-0000-0000000000a1', 'a1a1a1a1-0000-0000-0000-0000000000a1', encode(extensions.digest('share-a-two', 'sha256'), 'hex'), 7),
  ('b2b2b2b2-3331-0000-0000-0000000000b2', 'b2b2b2b2-0000-0000-0000-0000000000b2', encode(extensions.digest('share-b-one', 'sha256'), 'hex'), 7);

-- ===== As A: end one link =====
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;

-- The client sends a back-dated time; the trigger replaces it with the database time.
select is(public.revoke_test_affected($$update public.summary_shares set revoked_at = '2000-01-01' where id = 'a1a1a1a1-3331-0000-0000-0000000000a1'$$), 1,
  'A ends own share (1 row)');
reset role;
select is((select revoked_at = now() from public.summary_shares where id = 'a1a1a1a1-3331-0000-0000-0000000000a1'), true,
  'stored revoked_at is the database time, not the client value');
select is((select revoked_at from public.summary_shares where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'), null,
  'the other share of A is untouched');

set local role authenticated;
select throws_ok(
  $$update public.summary_shares set revoked_at = null where id = 'a1a1a1a1-3331-0000-0000-0000000000a1'$$, '55000', null,
  'an ended share cannot be revived (revoked_at back to null)');
select throws_ok(
  $$update public.summary_shares set revoked_at = now() + interval '1 day' where id = 'a1a1a1a1-3331-0000-0000-0000000000a1'$$, '55000', null,
  'an ended share cannot get another revoked_at');

-- ===== As A: nothing but revoked_at is updatable (column grant) =====
select throws_ok(
  $$update public.summary_shares set expires_at = now() + interval '1 year' where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$, '42501', null,
  'A cannot change expires_at');
select throws_ok(
  $$update public.summary_shares set token_hash = repeat('c', 64) where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$, '42501', null,
  'A cannot change token_hash');
select throws_ok(
  $$update public.summary_shares set lifetime_days = 14 where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$, '42501', null,
  'A cannot change lifetime_days');
select throws_ok(
  $$update public.summary_shares set created_at = now() where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$, '42501', null,
  'A cannot change created_at');
select throws_ok(
  $$update public.summary_shares set user_id = 'b2b2b2b2-0000-0000-0000-0000000000b2' where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$, '42501', null,
  'A cannot hand a share to B');

-- Active-list query shape: only the share that is neither ended nor expired.
select is((select array_agg(id) from public.summary_shares where revoked_at is null and expires_at > now()),
  array['a1a1a1a1-3332-0000-0000-0000000000a1']::uuid[],
  'active list for A holds only the share that is not ended');

-- ===== As anon =====
reset role;
select set_config('request.jwt.claims', '', true);
set local role anon;

select is(public.shared_summary('share-a-one'), null, 'the ended link returns null');
select isnt(public.shared_summary('share-a-two'), null, 'the other link of A still works');
select throws_ok(
  $$update public.summary_shares set revoked_at = now()$$, '42501', null,
  'anon cannot end a share (no update privilege)');

-- ===== Catalog facts =====
reset role;
select is((select prosecdef from pg_proc where oid = 'public.summary_shares_set_revoked()'::regprocedure), false,
  'summary_shares_set_revoked is not security definer');
select is((select proconfig from pg_proc where oid = 'public.summary_shares_set_revoked()'::regprocedure),
  array['search_path=""'], 'summary_shares_set_revoked has search_path pinned empty');
select is(has_function_privilege('anon', 'public.summary_shares_set_revoked()', 'execute'), false,
  'anon cannot execute the revoke trigger function');
select is(has_function_privilege('authenticated', 'public.summary_shares_set_revoked()', 'execute'), false,
  'authenticated cannot execute the revoke trigger function');
select is(has_column_privilege('authenticated', 'public.summary_shares', 'revoked_at', 'UPDATE'), true,
  'authenticated may update revoked_at');
select is(has_column_privilege('authenticated', 'public.summary_shares', 'expires_at', 'UPDATE'), false,
  'authenticated may not update expires_at');
select is(has_column_privilege('authenticated', 'public.summary_shares', 'token_hash', 'UPDATE'), false,
  'authenticated may not update token_hash');
select is(has_column_privilege('anon', 'public.summary_shares', 'revoked_at', 'UPDATE'), false,
  'anon may not update revoked_at');
select is((select prosecdef from pg_proc where oid = 'public.shared_summary(text)'::regprocedure), true,
  'shared_summary is still security definer');
select is((select proconfig from pg_proc where oid = 'public.shared_summary(text)'::regprocedure),
  array['search_path=""'], 'shared_summary still has search_path pinned empty');

-- ===== Canaries (weaken only the rule under test; the rollback restores everything) =====

-- (a) shared_summary without the revoked_at clause: the ended link starts to work again.
do $$
declare
  def text := pg_get_functiondef('public.shared_summary(text)'::regprocedure);
begin
  if position('and s.revoked_at is null' in def) = 0 then
    raise exception 'canary precondition: revoked_at clause not found in function definition';
  end if;
  execute replace(def, 'and s.revoked_at is null', '');
end;
$$;
set local role anon;
select isnt(public.shared_summary('share-a-one'), null,
  'canary: without the revoked_at clause an ended link returns a summary');
reset role;

-- (b) a column grant on expires_at: the owner can then extend a link (to 13 days: the 14-day CHECK
-- still caps it, so the canary stays inside that limit).
grant update (expires_at) on public.summary_shares to authenticated;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select is(public.revoke_test_affected($$update public.summary_shares set expires_at = now() + interval '13 days' where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$), 1,
  'canary: with a column grant on expires_at A can extend a link');
reset role;
select is((select expires_at = now() + interval '13 days' from public.summary_shares where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'), true,
  'canary: the extended expiry is stored');
revoke update (expires_at) on public.summary_shares from authenticated;

-- (c) without the revoke trigger the client picks revoked_at and can undo an ended link.
drop trigger summary_shares_set_revoked on public.summary_shares;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select is(public.revoke_test_affected($$update public.summary_shares set revoked_at = '2000-01-01' where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'$$), 1,
  'canary: without the trigger A can set a client-chosen revoked_at');
select is(public.revoke_test_affected($$update public.summary_shares set revoked_at = null where id = 'a1a1a1a1-3331-0000-0000-0000000000a1'$$), 1,
  'canary: without the trigger A can revive an ended link');
reset role;
select is((select revoked_at from public.summary_shares where id = 'a1a1a1a1-3331-0000-0000-0000000000a1'), null,
  'canary: the revived link has revoked_at null again');
select is((select revoked_at from public.summary_shares where id = 'a1a1a1a1-3332-0000-0000-0000000000a1'), '2000-01-01'::timestamptz,
  'canary: the client-chosen back-dated revoked_at is stored as sent');

select * from finish();
rollback;
