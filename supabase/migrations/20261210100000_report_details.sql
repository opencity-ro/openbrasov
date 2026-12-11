-- Detaliile interne ale unei sesizări, pentru echipa Open Brașov.
--
-- Cum s-a ales categoria (de AI, de om, sau propusă de AI și schimbată),
-- bifele și descrierea scurtă, textul așa cum l-a scris AI-ul (sau șablonul)
-- și numele cu care a semnat omul. Domiciliul nu ajunge aici niciodată.
-- Când sesizarea e confirmată ca trimisă, echipa primește aceste detalii pe
-- email (`notified_at` spune că s-a trimis, ca să plece o singură dată).
--
-- Tabel intern: fără acces din browser, se scrie și se citește doar de pe server.

create table public.report_details (
  report_id uuid primary key references public.reports (id) on delete cascade,
  petitioner_name text not null check (char_length(petitioner_name) between 5 and 121),
  category_source text not null
    check (category_source in ('ai', 'ai_changed', 'ai_failed', 'manual')),
  -- Doar când AI-ul a propus altă categorie decât cea trimisă.
  ai_category public.report_category,
  checks text[] not null default '{}',
  short_description text not null default '' check (char_length(short_description) <= 500),
  text_author text not null check (text_author in ('ai', 'template')),
  -- Textul cum l-a scris AI-ul sau șablonul; cel trimis e `reports.description`.
  original_text text not null check (char_length(original_text) <= 4000),
  notified_at timestamptz
);

comment on table public.report_details is
  'Detalii interne ale sesizării (cum s-a ales categoria, textul inițial, numele semnatarului); doar server.';

alter table public.report_details enable row level security;
revoke all on public.report_details from anon, authenticated;
