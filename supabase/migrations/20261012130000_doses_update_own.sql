-- Roadmap S-28 (dose-edit): let an authenticated owner update their own dose
-- rows (drug / dose_date) and nothing else. Until now doses had select, insert
-- and delete policies only, so an update matched 0 rows. The S-27 duplicate
-- trigger (doses_refuse_duplicate) already fires on updates of
-- user_id, drug, dose_date, so no trigger change is needed here.

create policy "doses_update_own" on public.doses
  for update to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
