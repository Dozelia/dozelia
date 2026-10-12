-- Let an update that keeps a dose's user, drug and date pass the duplicate rule (roadmap S-27).
-- `update of user_id, drug, dose_date` fires even when the SET list repeats the current values,
-- so a row that is one of two pre-existing duplicates could not be saved unchanged.
-- Only a write that moves a row onto a new key is checked.

create or replace function public.doses_refuse_duplicate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
    and new.user_id = old.user_id and new.drug = old.drug and new.dose_date = old.dose_date then
    return new;
  end if;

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
