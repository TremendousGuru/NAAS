alter table public.profiles
  add column if not exists institution_id uuid references public.tertiary_institutions(id) on delete set null;
create index if not exists profiles_institution_id_idx on public.profiles(institution_id) where institution_id is not null;
