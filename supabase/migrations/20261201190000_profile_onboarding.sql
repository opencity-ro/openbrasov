-- Momentul în care omul și-a confirmat profilul în fereastra de bun venit.
-- Gol înseamnă că fereastra încă trebuie arătată, la prima intrare în cont.
alter table public.profiles add column onboarded_at timestamptz;

comment on column public.profiles.onboarded_at is
  'Când a confirmat omul profilul în fereastra de bun venit; null = încă nu.';
