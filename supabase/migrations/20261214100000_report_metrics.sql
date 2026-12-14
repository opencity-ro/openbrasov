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

-- Sesizările pentru panou, doar pentru admin: ciornele, cele confirmate și cele
-- anulate, cu tot ce s-a ales pe pași. Fără argument, cele mai noi 500; cu un ID,
-- doar sesizarea aceea.
create function public.admin_reports(only_id uuid default null)
returns table (
  id uuid,
  number bigint,
  pin text,
  code text,
  category public.report_category,
  description text,
  address text,
  institution text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz,
  sent_at timestamptz,
  cancelled_at timestamptz,
  supports_report_id uuid,
  photo_type text,
  context_type text,
  petitioner_name text,
  category_source text,
  ai_category public.report_category,
  checks text[],
  short_description text,
  text_author text,
  original_text text,
  ai_rating smallint,
  category_ms integer,
  text_ms integer,
  create_ms integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    r.id, l.number, l.pin, l.code, r.category, r.description, r.address, r.institution,
    extensions.st_y(r.location::extensions.geometry),
    extensions.st_x(r.location::extensions.geometry),
    r.created_at, r.sent_at, r.cancelled_at, r.supports_report_id,
    l.photo_type, l.context_type,
    d.petitioner_name, d.category_source, d.ai_category, d.checks, d.short_description,
    d.text_author, d.original_text, d.ai_rating, d.category_ms, d.text_ms, d.create_ms
  from public.reports r
  left join public.report_links l on l.report_id = r.id
  left join public.report_details d on d.report_id = r.id
  where (select public.is_admin())
    and (only_id is null or r.id = only_id)
  order by r.created_at desc
  -- ponytail: cele mai noi 500; paginare când lista trece de atât.
  limit 500;
$$;

revoke all on function public.admin_reports(uuid) from public, anon;
grant execute on function public.admin_reports(uuid) to authenticated;

comment on function public.admin_reports(uuid) is
  'Sesizările cu detaliile interne, pentru tabelul din panou; doar pentru admin.';

-- Echipa nu mai primește email despre sesizări: totul se vede în panou.
alter table public.report_details drop column notified_at;
