alter table public.doses
  drop constraint doses_drug_check;

alter table public.doses
  add constraint doses_drug_allowed_values
  check (drug in ('ozempic', 'mounjaro', 'wegovy'));
