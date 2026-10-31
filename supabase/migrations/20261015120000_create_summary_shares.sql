-- Roadmap S-44 (summary-share-link): a time-limited, read-only link to the doctor summary.
--
-- Only the SHA-256 hash of the token is stored. Expiry is set by the database (trigger), never by
-- the client. Anonymous viewers read through exactly one function, shared_summary(token), which
-- returns the owner's summary lists and nothing else. No update/delete policy: listing and
-- revoking links is S-45.
--
-- The lifetime set (1, 7, 14) mirrors SHARE_LIFETIME_DAYS in src/lib/services/summary-share.ts:
-- change both together.

create extension if not exists pgcrypto with schema extensions;

create table public.summary_shares (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  lifetime_days smallint not null check (lifetime_days in (1, 7, 14)),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  constraint summary_shares_max_lifetime check (expires_at <= created_at + interval '14 days')
);

create index summary_shares_user_id_idx on public.summary_shares (user_id);

create function public.summary_shares_set_expiry()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.created_at := now();
  new.expires_at := now() + make_interval(days => new.lifetime_days);
  return new;
end;
$$;

revoke all on function public.summary_shares_set_expiry() from public, anon, authenticated;

create trigger summary_shares_set_expiry
  before insert on public.summary_shares
  for each row execute function public.summary_shares_set_expiry();

alter table public.summary_shares enable row level security;

create policy "summary_shares_select_own" on public.summary_shares
  for select to authenticated
  using (auth.uid() = user_id);

create policy "summary_shares_insert_own" on public.summary_shares
  for insert to authenticated
  with check (auth.uid() = user_id);

-- The one read path for anonymous viewers. The caps mirror DOSE_HISTORY_LIMIT (52),
-- WEIGHT_HISTORY_LIMIT (90), NAUSEA_SUMMARY_LIMIT (90) and NAUSEA_QUERY_MAX_ROWS (1000), each +1
-- where /summary fetches one extra row. Ordering mirrors doseHistoryQuery, weightHistoryQuery and
-- nauseaListQuery. Takes the raw token and hashes it here, so a leaked token_hash cannot be used.
-- Returns null for an unknown, expired or empty token. Exposes no user id, email or share id.
create function public.shared_summary(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_expires_at timestamptz;
  v_oldest_dose date;
begin
  if p_token is null or p_token = '' then
    return null;
  end if;

  select s.user_id, s.expires_at
    into v_user_id, v_expires_at
    from public.summary_shares s
   where s.token_hash = encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex')
     and s.expires_at > now();

  if v_user_id is null then
    return null;
  end if;

  select min(d.dose_date)
    into v_oldest_dose
    from (
      select dose_date
        from public.doses
       where user_id = v_user_id
       order by dose_date desc, created_at desc
       limit 52
    ) d;

  return jsonb_build_object(
    'expires_at', v_expires_at,
    'doses', coalesce((
      select jsonb_agg(jsonb_build_object('id', d.id, 'drug', d.drug, 'dose_date', d.dose_date)
                       order by d.dose_date desc, d.created_at desc)
        from (
          select id, drug, dose_date, created_at
            from public.doses
           where user_id = v_user_id
           order by dose_date desc, created_at desc
           limit 53
        ) d
    ), '[]'::jsonb),
    'weights', coalesce((
      select jsonb_agg(jsonb_build_object('id', w.id, 'entry_date', w.entry_date, 'weight_kg', w.weight_kg)
                       order by w.entry_date desc)
        from (
          select id, entry_date, weight_kg
            from public.weight_entries
           where user_id = v_user_id
           order by entry_date desc
           limit 91
        ) w
    ), '[]'::jsonb),
    'nausea_days', coalesce((
      select jsonb_agg(jsonb_build_object('day_date', n.day_date) order by n.day_date desc)
        from (
          select day_date
            from public.nausea_days
           where user_id = v_user_id
           order by day_date desc
           limit 91
        ) n
    ), '[]'::jsonb),
    'nausea_since', coalesce((
      select jsonb_agg(jsonb_build_object('day_date', n.day_date) order by n.day_date)
        from (
          select day_date
            from public.nausea_days
           where user_id = v_user_id
             and v_oldest_dose is not null
             and day_date >= v_oldest_dose
           order by day_date
           limit 1000
        ) n
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.shared_summary(text) from public, anon, authenticated;
grant execute on function public.shared_summary(text) to anon, authenticated;
