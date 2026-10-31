-- Roadmap S-45 (summary-share-revoke): the owner can end a share link before it expires.
--
-- A link is ended by setting revoked_at (null = not ended). The database stamps the time: a
-- before-update trigger overwrites whatever value the client sends with now() and refuses any
-- later change, so an ended link cannot be revived or back-dated. The owner may update that one
-- column only (column grant); there is still no delete policy and no way to read a link URL back
-- (only the SHA-256 hash is stored). An ended link behaves like an expired one: shared_summary
-- returns null for it, so the page shows the same 404 as for an unknown token.
--
-- shared_summary below is now the live definition (S-44 body plus `s.revoked_at is null`). Its
-- caps mirror DOSE_HISTORY_LIMIT (52), WEIGHT_HISTORY_LIMIT (90), NAUSEA_SUMMARY_LIMIT (90) and
-- NAUSEA_QUERY_MAX_ROWS (1000), each +1 where /summary fetches one extra row.

alter table public.summary_shares add column revoked_at timestamptz;

create function public.summary_shares_set_revoked()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.revoked_at is distinct from old.revoked_at then
    if old.revoked_at is not null then
      raise exception 'summary share is already ended' using errcode = '55000';
    end if;
    new.revoked_at := now();
  end if;
  return new;
end;
$$;

revoke all on function public.summary_shares_set_revoked() from public, anon, authenticated;

create trigger summary_shares_set_revoked
  before update on public.summary_shares
  for each row execute function public.summary_shares_set_revoked();

-- Supabase grants table-wide UPDATE to anon/authenticated by default; narrow it to one column.
revoke update on public.summary_shares from anon, authenticated;
grant update (revoked_at) on public.summary_shares to authenticated;

create policy "summary_shares_update_own" on public.summary_shares
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- The one read path for anonymous viewers. The caps mirror DOSE_HISTORY_LIMIT (52),
-- WEIGHT_HISTORY_LIMIT (90), NAUSEA_SUMMARY_LIMIT (90) and NAUSEA_QUERY_MAX_ROWS (1000), each +1
-- where /summary fetches one extra row. Ordering mirrors doseHistoryQuery, weightHistoryQuery and
-- nauseaListQuery. Takes the raw token and hashes it here, so a leaked token_hash cannot be used.
-- Returns null for an unknown, expired, ended or empty token. Exposes no user id, email or share id.
create or replace function public.shared_summary(p_token text)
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
     and s.expires_at > now()
     and s.revoked_at is null;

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
