-- Share link expiry proof (test-plan R2): the database clock decides expiry, at the exact boundary, for every
-- allowed lifetime (1, 7, 14 days), without sleeping. now() is constant inside a transaction, so links are aged by
-- rewriting created_at / expires_at relative to it; shared_summary runs in the same transaction and sees the same now().
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(15);

-- Setup as superuser: two accounts, each with a dose and a weight entry.
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('a3a3a3a3-0000-0000-0000-0000000000a3', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'expiry-a@example.test', now(), now()),
  ('b4b4b4b4-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'expiry-b@example.test', now(), now());

insert into public.doses (id, user_id, drug, dose_date)
values
  ('a3a3a3a3-1111-0000-0000-0000000000a3', 'a3a3a3a3-0000-0000-0000-0000000000a3', 'ozempic', '2026-01-01'),
  ('b4b4b4b4-1111-0000-0000-0000000000b4', 'b4b4b4b4-0000-0000-0000-0000000000b4', 'mounjaro', '2026-01-02');
insert into public.weight_entries (id, user_id, entry_date, weight_kg)
values
  ('a3a3a3a3-2222-0000-0000-0000000000a3', 'a3a3a3a3-0000-0000-0000-0000000000a3', '2026-01-01', 80.5),
  ('b4b4b4b4-2222-0000-0000-0000000000b4', 'b4b4b4b4-0000-0000-0000-0000000000b4', '2026-01-02', 70.0);

-- A gets, per lifetime, a link one second before its end (live), exactly at its end (edge) and one second past it
-- (past), plus one link that is both revoked and expired. B gets one ordinary live link. Inserted as superuser and
-- hashed by the database; the insert trigger stamps created_at / expires_at, so they are rewritten afterwards.
insert into public.summary_shares (user_id, token_hash, lifetime_days)
select 'a3a3a3a3-0000-0000-0000-0000000000a3', encode(extensions.digest(t.token, 'sha256'), 'hex'), t.lifetime_days
  from (values
    ('exp-1d-live', 1), ('exp-1d-edge', 1), ('exp-1d-past', 1),
    ('exp-7d-live', 7), ('exp-7d-edge', 7), ('exp-7d-past', 7),
    ('exp-14d-live', 14), ('exp-14d-edge', 14), ('exp-14d-past', 14),
    ('exp-revoked-past', 7)
  ) t(token, lifetime_days);
insert into public.summary_shares (user_id, token_hash, lifetime_days)
values ('b4b4b4b4-0000-0000-0000-0000000000b4', encode(extensions.digest('exp-b-live', 'sha256'), 'hex'), 14);

-- Each link keeps its full lifetime (expires_at - created_at = lifetime_days), so summary_shares_max_lifetime holds
-- and the row looks like one created lifetime_days before its end. Only the revoke trigger runs on update, and it
-- touches revoked_at alone.
update public.summary_shares s
   set expires_at = t.expires_at,
       created_at = t.expires_at - make_interval(days => s.lifetime_days)
  from (values
    ('exp-1d-live', now() + interval '1 second'),
    ('exp-1d-edge', now()),
    ('exp-1d-past', now() - interval '1 second'),
    ('exp-7d-live', now() + interval '1 second'),
    ('exp-7d-edge', now()),
    ('exp-7d-past', now() - interval '1 second'),
    ('exp-14d-live', now() + interval '1 second'),
    ('exp-14d-edge', now()),
    ('exp-14d-past', now() - interval '1 second'),
    ('exp-revoked-past', now() - interval '1 second')
  ) t(token, expires_at)
 where s.token_hash = encode(extensions.digest(t.token, 'sha256'), 'hex');
-- The revoke trigger stamps revoked_at with now() whatever value is sent.
update public.summary_shares
   set revoked_at = now()
 where token_hash = encode(extensions.digest('exp-revoked-past', 'sha256'), 'hex');

select is(
  (select count(*)::int from public.summary_shares
    where user_id = 'a3a3a3a3-0000-0000-0000-0000000000a3'
      and expires_at - created_at = make_interval(days => lifetime_days)
      and expires_at - now() in (interval '1 second', interval '0', interval '-1 second')),
  10, 'setup: all 10 of A''s links are aged to the boundary and keep their full lifetime');

-- ===== As anon, no session =====
select set_config('request.jwt.claims', '', true);
set local role anon;

-- A live link returns A's summary (A's weight id, not only "not null").
select is(public.shared_summary('exp-1d-live') -> 'weights' -> 0 ->> 'id', 'a3a3a3a3-2222-0000-0000-0000000000a3',
  '1-day link one second before its end returns A''s summary');
select is(public.shared_summary('exp-1d-edge'), null, '1-day link exactly at its end returns null');
select is(public.shared_summary('exp-1d-past'), null, '1-day link one second past its end returns null');
select is(public.shared_summary('exp-7d-live') -> 'weights' -> 0 ->> 'id', 'a3a3a3a3-2222-0000-0000-0000000000a3',
  '7-day link one second before its end returns A''s summary');
select is(public.shared_summary('exp-7d-edge'), null, '7-day link exactly at its end returns null');
select is(public.shared_summary('exp-7d-past'), null, '7-day link one second past its end returns null');
select is(public.shared_summary('exp-14d-live') -> 'weights' -> 0 ->> 'id', 'a3a3a3a3-2222-0000-0000-0000000000a3',
  '14-day link one second before its end returns A''s summary');
select is(public.shared_summary('exp-14d-edge'), null, '14-day link exactly at its end returns null');
select is(public.shared_summary('exp-14d-past'), null, '14-day link one second past its end returns null');

-- Both the revoked_at and the expires_at clause block this link: it proves that the combination stays dead, not
-- either clause on its own (the revoke canaries in summary_share_revoke.test.sql and the expiry ones here do that).
select is(public.shared_summary('exp-revoked-past'), null, 'a link that is revoked and expired returns null');

-- A's expired links do not end B's live link, and B's summary holds only B's rows.
select is((select array_agg(e ->> 'id') from jsonb_array_elements(public.shared_summary('exp-b-live') -> 'doses') e),
  array['b4b4b4b4-1111-0000-0000-0000000000b4'], 'B''s live link still returns B''s doses only');
select is((select array_agg(e ->> 'id') from jsonb_array_elements(public.shared_summary('exp-b-live') -> 'weights') e),
  array['b4b4b4b4-2222-0000-0000-0000000000b4'], 'B''s live link still returns B''s weights only');

-- Expired rows are no more visible to anon than live ones: the function is the only read path.
select is((select count(*)::int from public.summary_shares), 0, 'anon sees no summary_shares rows, expired ones included');

-- ===== Canary (weaken only the boundary comparison) =====
reset role;

-- With `>=` the link whose expires_at equals now() starts to work. No other clause blocks the edge links: their token
-- is valid and revoked_at is null, so this assertion turning non-null is down to the comparison alone. Removing the
-- expiry clause entirely is the canary in summary_share_link.test.sql (section "Canaries", case (a)).
do $$
declare
  def text := pg_get_functiondef('public.shared_summary(text)'::regprocedure);
begin
  if position('and s.expires_at > now()' in def) = 0 then
    raise exception 'canary precondition: expiry clause not found in function definition';
  end if;
  execute replace(def, 'and s.expires_at > now()', 'and s.expires_at >= now()');
end;
$$;
set local role anon;
select isnt(public.shared_summary('exp-7d-edge'), null,
  'canary: with expires_at >= now() a link exactly at its end returns a summary');
reset role;

select * from finish();
rollback;
