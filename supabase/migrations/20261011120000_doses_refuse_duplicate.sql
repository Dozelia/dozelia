-- Refuse a second dose with the same drug and date for the same user (roadmap S-27).
-- Deliberately a trigger, not a unique index: production may already hold duplicate rows,
-- a unique index would fail to build on them, and this rule must not delete or change health
-- data. Existing duplicates stay untouched; only new writes that add one are refused.
-- Handling of pre-existing duplicates is a FOLLOW-UP (see the change's decisions.md).

create index doses_user_drug_date_idx on public.doses (user_id, drug, dose_date);

create function public.doses_refuse_duplicate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- Serialise concurrent writes of the same key so the second sees the first after commit.
  perform pg_advisory_xact_lock(
    hashtextextended(new.user_id::text || '|' || new.drug || '|' || to_char(new.dose_date, 'YYYY-MM-DD'), 0)
  );

  if exists (
    select 1 from public.doses d
    where d.user_id = new.user_id and d.drug = new.drug
      and d.dose_date = new.dose_date and d.id <> new.id
  ) then
    raise exception using errcode = 'unique_violation', message = 'doses_same_drug_date';
  end if;

  return new;
end;
$$;

create trigger doses_refuse_duplicate
before insert or update of user_id, drug, dose_date on public.doses
for each row execute function public.doses_refuse_duplicate();
