-- Summary share link proof (roadmap S-44): the public function exposes only one owner's summary
-- lists for one valid unexpired token, and expiry is decided by the database.
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(33);

-- Setup as superuser: two accounts, each with a dose, weight entry and nausea day.
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('a1a1a1a1-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'share-a@example.test', now(), now()),
  ('b2b2b2b2-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'share-b@example.test', now(), now());

insert into public.doses (id, user_id, drug, dose_date)
values
  ('a1a1a1a1-1111-0000-0000-0000000000a1', 'a1a1a1a1-0000-0000-0000-0000000000a1', 'ozempic', '2026-01-01'),
  ('a1a1a1a1-1112-0000-0000-0000000000a1', 'a1a1a1a1-0000-0000-0000-0000000000a1', 'ozempic', '2026-01-08'),
  ('b2b2b2b2-1111-0000-0000-0000000000b2', 'b2b2b2b2-0000-0000-0000-0000000000b2', 'ozempic', '2026-01-02');
insert into public.weight_entries (id, user_id, entry_date, weight_kg)
values
  ('a1a1a1a1-2222-0000-0000-0000000000a1', 'a1a1a1a1-0000-0000-0000-0000000000a1', '2026-01-01', 80.5),
  ('b2b2b2b2-2222-0000-0000-0000000000b2', 'b2b2b2b2-0000-0000-0000-0000000000b2', '2026-01-02', 70.0);
insert into public.nausea_days (user_id, day_date)
values
  ('a1a1a1a1-0000-0000-0000-0000000000a1', '2026-01-03'),
  ('b2b2b2b2-0000-0000-0000-0000000000b2', '2026-01-04');

-- Shares inserted as superuser, hashed by the database. The expired one is aged afterwards
-- (the trigger only runs on insert).
insert into public.summary_shares (user_id, token_hash, lifetime_days)
values
  ('a1a1a1a1-0000-0000-0000-0000000000a1', encode(extensions.digest('share-a-token', 'sha256'), 'hex'), 7),
  ('a1a1a1a1-0000-0000-0000-0000000000a1', encode(extensions.digest('share-a-expired', 'sha256'), 'hex'), 1),
  ('b2b2b2b2-0000-0000-0000-0000000000b2', encode(extensions.digest('share-b-token', 'sha256'), 'hex'), 7);
update public.summary_shares
   set expires_at = now() - interval '1 minute'
 where token_hash = encode(extensions.digest('share-a-expired', 'sha256'), 'hex');

-- Helper: the key set of a jsonb object, sorted.
create function public.share_test_keys(j jsonb)
returns text[]
language sql
as $$ select coalesce(array_agg(k order by k), '{}') from jsonb_object_keys(j) k $$;

-- ===== As anon, no session =====
select set_config('request.jwt.claims', '', true);
set local role anon;

select isnt(public.shared_summary('share-a-token'), null, 'valid token returns a summary (schema-qualified body works with empty search_path)');
select is(public.share_test_keys(public.shared_summary('share-a-token')),
  array['doses', 'expires_at', 'nausea_days', 'nausea_since', 'weights'],
  'top-level keys are exactly expires_at, doses, weights, nausea_days, nausea_since');
select is(public.share_test_keys(public.shared_summary('share-a-token') -> 'doses' -> 0),
  array['dose_date', 'drug', 'id'], 'dose element keys are exactly id, drug, dose_date');
select is(public.share_test_keys(public.shared_summary('share-a-token') -> 'weights' -> 0),
  array['entry_date', 'id', 'weight_kg'], 'weight element keys are exactly id, entry_date, weight_kg');
select is(public.share_test_keys(public.shared_summary('share-a-token') -> 'nausea_days' -> 0),
  array['day_date'], 'nausea day element keys are exactly day_date');

select is((select array_agg(e ->> 'id') from jsonb_array_elements(public.shared_summary('share-a-token') -> 'doses') e),
  array['a1a1a1a1-1112-0000-0000-0000000000a1', 'a1a1a1a1-1111-0000-0000-0000000000a1'],
  'doses are A''s only, newest first');
select is((select array_agg(e ->> 'id') from jsonb_array_elements(public.shared_summary('share-a-token') -> 'weights') e),
  array['a1a1a1a1-2222-0000-0000-0000000000a1'], 'weights are A''s only');
select is((select array_agg(e ->> 'day_date') from jsonb_array_elements(public.shared_summary('share-a-token') -> 'nausea_days') e),
  array['2026-01-03'], 'nausea days are A''s only');
select is((select array_agg(e ->> 'day_date') from jsonb_array_elements(public.shared_summary('share-a-token') -> 'nausea_since') e),
  array['2026-01-03'], 'nausea_since holds A''s days since the oldest shown dose');
select is(public.shared_summary('share-a-token')::text like '%b2b2b2b2%', false, 'no B id appears anywhere in A''s summary');
select is(public.shared_summary('share-a-token')::text like '%example.test%', false, 'no email appears in the summary');
select is(public.shared_summary('share-a-token')::text like '%a1a1a1a1-0000%', false, 'A user id does not appear in the summary');

select is(public.shared_summary('not-a-token'), null, 'unknown token returns null');
select is(public.shared_summary('share-a-expired'), null, 'expired token returns null');
select is(public.shared_summary(encode(extensions.digest('share-a-token', 'sha256'), 'hex')), null,
  'the stored hash is not a credential');
select is(public.shared_summary(null), null, 'null token returns null');
select is(public.shared_summary(''), null, 'empty token returns null');

select is((select count(*)::int from public.summary_shares), 0, 'anon sees no summary_shares rows');
select is(has_function_privilege('anon', 'public.shared_summary(text)', 'execute'), true, 'anon may execute shared_summary');
select is(has_function_privilege('anon', 'public.summary_shares_set_expiry()', 'execute'), false, 'anon cannot execute the expiry trigger function');

-- search_path is pinned empty on both functions (a security definer without it can be hijacked
-- through objects created earlier on the caller's path); only shared_summary runs as definer.
select is((select prosecdef from pg_proc where oid = 'public.shared_summary(text)'::regprocedure), true,
  'shared_summary is security definer');
select is((select proconfig from pg_proc where oid = 'public.shared_summary(text)'::regprocedure),
  array['search_path=""'], 'shared_summary has search_path pinned empty');
select is((select prosecdef from pg_proc where oid = 'public.summary_shares_set_expiry()'::regprocedure), false,
  'summary_shares_set_expiry is not security definer');
select is((select proconfig from pg_proc where oid = 'public.summary_shares_set_expiry()'::regprocedure),
  array['search_path=""'], 'summary_shares_set_expiry has search_path pinned empty');

-- ===== Hash parity with the TS test vector =====
reset role;
select is(encode(extensions.digest(convert_to('abc', 'UTF8'), 'sha256'), 'hex'),
  'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad', 'database SHA-256 of "abc" equals the vector pinned in the TS test');

-- ===== Expiry is the server''s: trigger overwrites client values, CHECK limits lifetime =====
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into public.summary_shares (user_id, token_hash, lifetime_days, created_at, expires_at)
    values ('a1a1a1a1-0000-0000-0000-0000000000a1', repeat('1', 64), 7, '2000-01-01', '2099-01-01')$$,
  'owner inserts a share with client-supplied created_at and expires_at');
select is((select expires_at - created_at from public.summary_shares where token_hash = repeat('1', 64)), interval '7 days',
  'stored expires_at is created_at + 7 days, whatever the client sent');
select is((select created_at = now() from public.summary_shares where token_hash = repeat('1', 64)), true,
  'stored created_at is the database time');
select throws_ok(
  $$insert into public.summary_shares (user_id, token_hash, lifetime_days)
    values ('a1a1a1a1-0000-0000-0000-0000000000a1', repeat('2', 64), 30)$$, '23514', null,
  'a lifetime of 30 days is rejected');

-- ===== Canaries (weaken only the rule under test) =====
reset role;

-- (a) function without the expiry comparison: the expired token starts to work.
do $$
declare
  def text := pg_get_functiondef('public.shared_summary(text)'::regprocedure);
begin
  if position('and s.expires_at > now()' in def) = 0 then
    raise exception 'canary precondition: expiry clause not found in function definition';
  end if;
  execute replace(def, 'and s.expires_at > now()', '');
end;
$$;
set local role anon;
select isnt(public.shared_summary('share-a-expired'), null,
  'canary: without the expires_at comparison an expired token returns a summary');
reset role;

-- (b) without the trigger a far-future expiry is stopped only by the 14-day CHECK; without both it is stored as sent.
drop trigger summary_shares_set_expiry on public.summary_shares;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select throws_ok(
  $$insert into public.summary_shares (user_id, token_hash, lifetime_days, expires_at)
    values ('a1a1a1a1-0000-0000-0000-0000000000a1', repeat('3', 64), 7, '2099-01-01')$$, '23514', null,
  'canary: without the trigger the 14-day CHECK rejects a far-future expires_at');
reset role;
alter table public.summary_shares drop constraint summary_shares_max_lifetime;
select set_config('request.jwt.claims', '{"sub":"a1a1a1a1-0000-0000-0000-0000000000a1","role":"authenticated"}', true);
set local role authenticated;
select lives_ok(
  $$insert into public.summary_shares (user_id, token_hash, lifetime_days, expires_at)
    values ('a1a1a1a1-0000-0000-0000-0000000000a1', repeat('3', 64), 7, '2099-01-01')$$,
  'canary: without trigger and CHECK a far-future expires_at is accepted');
reset role;
select is((select expires_at from public.summary_shares where token_hash = repeat('3', 64)), '2099-01-01'::timestamptz,
  'canary: the far-future expiry is stored as sent');

select * from finish();
rollback;
