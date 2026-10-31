-- Account deletion cascade proof (roadmap S-15, PRD MS-02 / MS-03).
-- The table list comes from the Postgres catalog, never from a hard-coded list.
-- Runs in one transaction that is rolled back; nothing here persists.
begin;

create extension if not exists pgtap with schema extensions;

select plan(25);

-- Detector (a)+(b): FKs in public that point at auth.users, or at a public table already
-- reachable from auth.users through cascading FKs, without ON DELETE CASCADE.
create function public.cascade_test_noncascading_fks()
returns setof text
language sql
as $$
  with recursive reach(oid) as (
    select 'auth.users'::regclass::oid
    union
    select c.conrelid
    from pg_constraint c
    join reach r on c.confrelid = r.oid
    where c.contype = 'f'
      and c.confdeltype = 'c'
      and c.connamespace = 'public'::regnamespace
  )
  select format('%I.%I', n.nspname, cl.relname)
  from pg_constraint c
  join pg_class cl on cl.oid = c.conrelid
  join pg_namespace n on n.oid = cl.relnamespace
  where c.contype = 'f'
    and n.nspname = 'public'
    and c.confrelid in (select oid from reach)
    and c.confdeltype <> 'c'
$$;

-- Detector (c): user-like uuid columns in public that are not part of any FK.
create function public.cascade_test_unlinked_user_columns()
returns setof text
language sql
as $$
  select format('%I.%I.%I', n.nspname, cl.relname, a.attname)
  from pg_attribute a
  join pg_class cl on cl.oid = a.attrelid
  join pg_namespace n on n.oid = cl.relnamespace
  where n.nspname = 'public'
    and cl.relkind in ('r', 'p')
    and a.attnum > 0
    and not a.attisdropped
    and a.atttypid = 'uuid'::regtype
    and (a.attname in ('user_id', 'owner_id') or a.attname like '%\_user\_id')
    and not exists (
      select 1 from pg_constraint c
      where c.contype = 'f' and c.conrelid = cl.oid and a.attnum = any (c.conkey)
    )
$$;

-- Every public table with a direct FK to auth.users, and the referencing column.
create function public.cascade_test_user_tables()
returns table (tbl text, col text)
language sql
as $$
  select format('%I.%I', n.nspname, cl.relname), a.attname::text
  from pg_constraint c
  join pg_class cl on cl.oid = c.conrelid
  join pg_namespace n on n.oid = cl.relnamespace
  join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
  where c.contype = 'f'
    and c.confrelid = 'auth.users'::regclass
    and n.nspname = 'public'
$$;

-- User tables with no row for uid.
create function public.cascade_test_tables_without_rows(uid uuid)
returns setof text
language plpgsql
as $$
declare
  t record;
  n bigint;
begin
  for t in select * from public.cascade_test_user_tables() loop
    execute format('select count(*) from %s where %I = $1', t.tbl, t.col) into n using uid;
    if n = 0 then
      return next t.tbl;
    end if;
  end loop;
end;
$$;

-- User tables with at least one row for uid.
create function public.cascade_test_tables_with_rows(uid uuid)
returns setof text
language plpgsql
as $$
declare
  t record;
  n bigint;
begin
  for t in select * from public.cascade_test_user_tables() loop
    execute format('select count(*) from %s where %I = $1', t.tbl, t.col) into n using uid;
    if n > 0 then
      return next t.tbl;
    end if;
  end loop;
end;
$$;

-- ===== Structural detectors on the real schema (before any canary exists) =====
select is_empty($$select * from public.cascade_test_noncascading_fks()$$,
  'every FK into auth.users (or a cascade-reachable table) is ON DELETE CASCADE');
select is_empty($$select * from public.cascade_test_unlinked_user_columns()$$,
  'no user-like uuid column in public lacks a foreign key');

select set_has(
  $$select tbl from public.cascade_test_user_tables()$$,
  $$values ('public.profiles'), ('public.doses'), ('public.weight_entries'), ('public.nausea_days'), ('public.summary_shares')$$,
  'catalog discovery finds profiles, doses, weight entries, nausea days and summary shares');

select diag('Tapering has no table: its deletion is covered only through doses.');

-- ===== Setup as superuser: two accounts (profiles come from the on_auth_user_created trigger) =====
insert into auth.users (id, instance_id, aud, role, email, created_at, updated_at)
values
  ('cccccccc-0000-0000-0000-00000000000c', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cascade-a@example.test', now(), now()),
  ('dddddddd-0000-0000-0000-00000000000d', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'cascade-b@example.test', now(), now());

update public.profiles set weight = 70 where id = 'dddddddd-0000-0000-0000-00000000000d';

insert into public.doses (id, user_id, drug, dose_date)
values
  ('cccccccc-1111-0000-0000-00000000000c', 'cccccccc-0000-0000-0000-00000000000c', 'ozempic', '2026-01-01'),
  ('dddddddd-1111-0000-0000-00000000000d', 'dddddddd-0000-0000-0000-00000000000d', 'ozempic', '2026-01-02');

insert into public.weight_entries (id, user_id, entry_date, weight_kg)
values
  ('cccccccc-2222-0000-0000-00000000000c', 'cccccccc-0000-0000-0000-00000000000c', '2026-01-01', 80.5),
  ('dddddddd-2222-0000-0000-00000000000d', 'dddddddd-0000-0000-0000-00000000000d', '2026-01-02', 70.0);

insert into public.nausea_days (user_id, day_date)
values
  ('cccccccc-0000-0000-0000-00000000000c', '2026-01-01'),
  ('dddddddd-0000-0000-0000-00000000000d', '2026-01-02');

insert into public.summary_shares (id, user_id, token_hash, lifetime_days)
values
  ('cccccccc-3333-0000-0000-00000000000c', 'cccccccc-0000-0000-0000-00000000000c', repeat('c', 64), 7),
  ('dddddddd-3333-0000-0000-00000000000d', 'dddddddd-0000-0000-0000-00000000000d', repeat('d', 64), 7);

-- Precondition: both accounts have a row in every discovered table (a new user table nobody seeded fails here).
select is_empty($$select * from public.cascade_test_tables_without_rows('cccccccc-0000-0000-0000-00000000000c')$$,
  'precondition: A has a row in every discovered user table (seed any new table here)');
select is_empty($$select * from public.cascade_test_tables_without_rows('dddddddd-0000-0000-0000-00000000000d')$$,
  'precondition: B has a row in every discovered user table (seed any new table here)');

-- ===== Delete A the way GoTrue does (hard delete) =====
select lives_ok($$delete from auth.users where id = 'cccccccc-0000-0000-0000-00000000000c'$$,
  'hard delete of account A succeeds');

select is_empty($$select * from public.cascade_test_tables_with_rows('cccccccc-0000-0000-0000-00000000000c')$$,
  'A has no rows left in any discovered user table');
select is_empty($$select * from public.cascade_test_tables_without_rows('dddddddd-0000-0000-0000-00000000000d')$$,
  'B still has rows in every discovered user table');

select is((select array_agg(id) from public.profiles where id = 'dddddddd-0000-0000-0000-00000000000d'),
  array['dddddddd-0000-0000-0000-00000000000d']::uuid[], 'B profile survives A deletion');
select is((select weight from public.profiles where id = 'dddddddd-0000-0000-0000-00000000000d'), 70::numeric,
  'B profile weight unchanged');
select is((select array_agg(id) from public.doses where user_id = 'dddddddd-0000-0000-0000-00000000000d'),
  array['dddddddd-1111-0000-0000-00000000000d']::uuid[], 'B dose survives A deletion');
select is((select array_agg(id) from public.weight_entries where user_id = 'dddddddd-0000-0000-0000-00000000000d'),
  array['dddddddd-2222-0000-0000-00000000000d']::uuid[], 'B weight entry survives A deletion');
select is((select array_agg(day_date) from public.nausea_days where user_id = 'dddddddd-0000-0000-0000-00000000000d'),
  array['2026-01-02']::date[], 'B nausea day survives A deletion');

select is((select array_agg(id) from public.summary_shares where user_id = 'dddddddd-0000-0000-0000-00000000000d'),
  array['dddddddd-3333-0000-0000-00000000000d']::uuid[], 'B share survives A deletion');
select is((select count(*)::int from public.summary_shares where user_id = 'cccccccc-0000-0000-0000-00000000000c'), 0,
  'A shares are gone');

select is((select count(*)::int from public.profiles where id = 'cccccccc-0000-0000-0000-00000000000c'), 0,
  'A profile is gone');
select is((select count(*)::int from public.doses where user_id = 'cccccccc-0000-0000-0000-00000000000c'), 0,
  'A doses are gone');
select is((select count(*)::int from public.weight_entries where user_id = 'cccccccc-0000-0000-0000-00000000000c'), 0,
  'A weight entries are gone');
select is((select count(*)::int from public.nausea_days where user_id = 'cccccccc-0000-0000-0000-00000000000c'), 0,
  'A nausea days are gone');

-- ===== Canaries (cumulative; created only after the real deletion assertions) =====
create table public.cascade_canary_no_cascade (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id)
);
select set_eq(
  $$select * from public.cascade_test_noncascading_fks()$$,
  $$values ('public.cascade_canary_no_cascade')$$,
  'canary: FK to auth.users without cascade is reported');

create table public.cascade_canary_child (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles (id)
);
select set_eq(
  $$select * from public.cascade_test_noncascading_fks()$$,
  $$values ('public.cascade_canary_no_cascade'), ('public.cascade_canary_child')$$,
  'canary: non-cascading child of a cascade-reachable table is reported');

create table public.cascade_canary_unlinked (
  id uuid primary key default gen_random_uuid(),
  user_id uuid
);
select set_eq(
  $$select * from public.cascade_test_unlinked_user_columns()$$,
  $$values ('public.cascade_canary_unlinked.user_id')$$,
  'canary: user_id column without a foreign key is reported');

select lives_ok(
  $$insert into public.cascade_canary_no_cascade (user_id) values ('dddddddd-0000-0000-0000-00000000000d')$$,
  'canary: seed B into the no-cascade table');

create table public.cascade_canary_unseeded (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade
);
select set_eq(
  $$select * from public.cascade_test_tables_without_rows('dddddddd-0000-0000-0000-00000000000d')$$,
  $$values ('public.cascade_canary_unseeded')$$,
  'canary: a cascading but unseeded user table is reported by the sweep');

select throws_ok(
  $$delete from auth.users where id = 'dddddddd-0000-0000-0000-00000000000d'$$, '23503', null,
  'canary: a seeded no-cascade table blocks account deletion');

select * from finish();
rollback;
