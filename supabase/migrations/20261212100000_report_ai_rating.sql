-- Nota pe care omul o dă textului scris de AI (1–5 stele), pe ecranul final.
-- Doar pentru sesizările al căror text l-a scris AI-ul; o vede echipa în panou.

alter table public.report_details
  add column ai_rating smallint check (ai_rating between 1 and 5),
  add column ai_rated_at timestamptz,
  add constraint report_details_ai_rating_only_for_ai
    check (ai_rating is null or text_author = 'ai');
