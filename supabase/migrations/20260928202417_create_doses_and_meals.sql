create table public.doses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  drug text not null check (drug = 'ozempic'),
  dose_date date not null,
  created_at timestamptz not null default now()
);

alter table public.doses enable row level security;

create policy "doses_select_own" on public.doses
  for select to authenticated
  using (auth.uid() = user_id);

create policy "doses_insert_own" on public.doses
  for insert to authenticated
  with check (auth.uid() = user_id);

create policy "doses_delete_own" on public.doses
  for delete to authenticated
  using (auth.uid() = user_id);

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  protein_g numeric(5, 1) not null,
  description text not null,
  dietary_tags text[] not null default '{}'::text[],
  nausea_friendly boolean not null default false,
  constraint meals_dietary_tags_allowed_values check (
    dietary_tags <@ array['lactose_intolerance', 'vegetarian', 'vegan', 'gluten_free']::text[]
  )
);

alter table public.meals enable row level security;

create policy "meals_select_authenticated" on public.meals
  for select to authenticated
  using (true);

-- Seed catalog: covers all four dietary tags individually and in combination
-- (including a fully-tagged meal, which alone satisfies every possible
-- exclusion subset), plus an untagged meal usable only by a user with no
-- active exclusions. Split roughly evenly between nausea_friendly true/false
-- so every exclusion combination still has both kinds of option.
insert into public.meals (name, protein_g, description, dietary_tags, nausea_friendly)
values
  (
    'Miska jogurtu greckiego z twarogiem i orzechami',
    28.0,
    'Kremowe połączenie jogurtu greckiego, twarogu i orzechów – lekkie i sycące śniadanie białkowe.',
    array['vegetarian', 'gluten_free']::text[],
    true
  ),
  (
    'Pierś z kurczaka z ryżem i warzywami',
    40.0,
    'Soczysta pierś z kurczaka podana z ryżem i duszonymi warzywami sezonowymi.',
    array['lactose_intolerance', 'gluten_free']::text[],
    false
  ),
  (
    'Duszona soczewica z warzywami korzeniowymi',
    22.0,
    'Duszona soczewica z marchewką, pietruszką i selerem, doprawiona ziołami – sycące danie roślinne.',
    array['lactose_intolerance', 'vegetarian', 'vegan', 'gluten_free']::text[],
    false
  ),
  (
    'Koktajl proteinowy bananowy',
    30.0,
    'Koktajl proteinowy na bazie mleka migdałowego, banana i roślinnego białka w proszku.',
    array['lactose_intolerance', 'vegetarian', 'vegan', 'gluten_free']::text[],
    true
  ),
  (
    'Omlet z żółtym serem i szpinakiem',
    26.0,
    'Puszysty omlet z żółtym serem i świeżym szpinakiem, podany na ciepło.',
    array['vegetarian', 'gluten_free']::text[],
    true
  ),
  (
    'Tofu sauté z warzywami i sosem sojowym',
    24.0,
    'Tofu smażone z papryką, brokułem i sosem sojowym, podane z warzywami na parze.',
    array['lactose_intolerance', 'vegetarian', 'vegan']::text[],
    false
  ),
  (
    'Pieczony łosoś z młodymi ziemniakami',
    35.0,
    'Pieczony łosoś norweski z młodymi ziemniakami i koperkiem.',
    array['lactose_intolerance', 'gluten_free']::text[],
    true
  ),
  (
    'Kanapka z pastą jajeczną na pełnoziarnistym pieczywie',
    20.0,
    'Kanapka na pełnoziarnistym pieczywie z pastą z jajka i majonezu.',
    array['lactose_intolerance', 'vegetarian']::text[],
    false
  ),
  (
    'Twarożek wiejski ze szczypiorkiem i pomidorem',
    24.0,
    'Twarożek wiejski ze szczypiorkiem, pomidorem i szczyptą soli.',
    array['vegetarian', 'gluten_free']::text[],
    true
  ),
  (
    'Tradycyjne pierogi z mięsem',
    18.0,
    'Tradycyjne pierogi z mięsem wieprzowym, podane z okrasą.',
    '{}'::text[],
    false
  ),
  (
    'Krem z dyni z prażonymi pestkami',
    14.0,
    'Aksamitny krem z dyni z prażonymi pestkami słonecznika.',
    array['vegetarian', 'gluten_free']::text[],
    true
  ),
  (
    'Szakszuka z fetą',
    22.0,
    'Szakszuka z jajkami, pomidorami, papryką i kruszoną fetą.',
    array['vegetarian', 'gluten_free']::text[],
    false
  );
