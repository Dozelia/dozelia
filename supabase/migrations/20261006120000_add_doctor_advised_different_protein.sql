-- Consent-based yes/no flag: the user says their doctor advised a different protein intake.
-- Additive: default false keeps existing rows and the handle_new_user trigger valid.
alter table public.profiles
  add column doctor_advised_different_protein boolean not null default false;

comment on column public.profiles.doctor_advised_different_protein is
  'Consent-based flag used only to hide the protein goal and protein-based meal list. Holds no diagnosis.';
