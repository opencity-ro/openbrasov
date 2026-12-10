-- Trimiterea sesizării.
--
-- Sesizarea se creează când omul își pregătește emailul și rămâne ascunsă
-- până confirmă că l-a trimis (`sent_at`). Ce nu se confirmă în 7 zile se
-- șterge de pe server, cu tot cu poze.
--
-- ID-ul (număr + pin), pinul și codul linkului de poze stau într-un tabel separat, intern:
-- tabelul de sesizări e public (citire directă și Realtime), deci nimic secret
-- nu are voie să stea în el.

alter table public.reports
  add column sent_at timestamptz,
  add column has_photo boolean not null default false;

comment on column public.reports.sent_at is
  'Când a confirmat omul că a trimis emailul; null = sesizare încă ascunsă.';
comment on column public.reports.has_photo is
  'Sesizarea are poză la noi (se servește prin /api/sesizare/poza/{id}).';

-- Sesizările de dinainte erau deja publice.
update public.reports set sent_at = created_at where sent_at is null;

create index reports_unsent_idx on public.reports (created_at) where sent_at is null;

drop policy "reports are readable by everyone" on public.reports;
create policy "sent reports are readable by everyone"
  on public.reports for select
  to anon, authenticated
  using (sent_at is not null);

-- Sesizările se scriu doar de pe server, după validare și limite.
drop policy "authenticated users create their own reports" on public.reports;

-- Vederea publică: aceeași, plus dacă are poză. Rulează cu drepturile
-- apelantului, deci arată doar sesizările confirmate.
drop view if exists public.public_reports;
create view public.public_reports
with (security_invoker = true)
as
  select
    r.id,
    r.category,
    r.status,
    r.description,
    r.address,
    extensions.st_y (r.location::extensions.geometry) as latitude,
    extensions.st_x (r.location::extensions.geometry) as longitude,
    r.institution,
    r.created_at,
    r.resolved_at,
    public.report_author_label (r.author_id) as author_label,
    r.has_photo
  from public.reports r;

comment on view public.public_reports is
  'Sesizările așa cum apar pe harta publică: coordonate simple și autor mascat.';

grant select on public.public_reports to anon, authenticated;

-- Numărul sesizării (`{number}-{pin}`), codul linkului de poze și amprenta IP,
-- pentru limite. Acces doar de pe server.
create table public.report_links (
  report_id uuid primary key references public.reports (id) on delete cascade,
  number bigint generated always as identity unique,
  pin text not null check (pin ~ '^[2-9A-HJKMNP-Z]{8}$'),
  code text not null check (code ~ '^[a-z0-9]{6}$'),
  -- Se golește după o zi: limitele nu privesc mai departe de atât.
  ip_hash text,
  -- Gol când sesizarea pleacă fără poză.
  photo_type text check (photo_type in ('image/webp', 'image/jpeg')),
  context_type text check (context_type in ('image/webp', 'image/jpeg')),
  created_at timestamptz not null default now()
);

create index report_links_ip_created_idx on public.report_links (ip_hash, created_at desc);

alter table public.report_links enable row level security;
revoke all on table public.report_links from anon, authenticated;

comment on table public.report_links is
  'Numărul public, codul linkului de poze și amprenta IP ale fiecărei sesizări. Acces doar de pe server.';

-- Pozele sesizărilor. Fără reguli de acces: le citește și le scrie doar serverul.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('poze-sesizari', 'poze-sesizari', false, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;
