alter table public.profiles
  drop constraint dietary_exclusions_allowed_values;

alter table public.profiles
  add constraint dietary_exclusions_allowed_values
  check (dietary_exclusions <@ array['lactose_intolerance', 'vegetarian', 'vegan', 'gluten_free']::text[]);
