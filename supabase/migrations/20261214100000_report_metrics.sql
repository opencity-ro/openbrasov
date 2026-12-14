-- Timpii unei sesizări, măsurați în pagină: cât a căutat AI-ul categoria din
-- poză, cât a durat scrierea textului și cât i-a luat omului de la deschiderea
-- formularului până la „Pregătește emailul”. În milisecunde; lipsesc la
-- sesizările de dinainte și când pasul nu a avut loc (fără poză, de exemplu).

alter table public.report_details
  add column category_ms integer check (category_ms between 0 and 600000),
  add column text_ms integer check (text_ms between 0 and 600000),
  add column create_ms integer check (create_ms between 0 and 86400000);

-- Mediile pentru panou, doar pentru admin: sesizările confirmate, timpii și
-- nota medie dată textelor scrise de AI.
create function public.admin_report_stats()
returns table (
  reports bigint,
  category_ms numeric,
  text_ms numeric,
  rating numeric,
  rated bigint,
  rateable bigint,
  create_ms numeric,
  confirm_ms numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*),
    avg(d.category_ms),
    avg(d.text_ms) filter (where d.text_author = 'ai'),
    avg(d.ai_rating),
    count(d.ai_rating),
    count(*) filter (where d.text_author = 'ai'),
    avg(d.create_ms),
    avg(extract(epoch from (r.sent_at - r.created_at)) * 1000)
  from public.reports r
  join public.report_details d on d.report_id = r.id
  where r.sent_at is not null
    and (select public.is_admin());
$$;

revoke all on function public.admin_report_stats() from public, anon;
grant execute on function public.admin_report_stats() to authenticated;

comment on function public.admin_report_stats() is
  'Mediile sesizărilor confirmate (timpi, nota AI), doar pentru admin.';
