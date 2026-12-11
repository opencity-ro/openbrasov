-- Susținerea unei sesizări.
--
-- Când cineva sesizează o problemă deja sesizată și alege să o susțină, sesizarea
-- lui pleacă la instituții ca de obicei, dar e legată de cea inițială
-- (`supports_report_id`): pe hartă rămâne un singur punct, cu un susținător în plus.
-- Legătura arată mereu spre sesizarea inițială, niciodată spre altă susținere.

alter table public.reports
  add column supports_report_id uuid references public.reports (id) on delete set null;

comment on column public.reports.supports_report_id is
  'Sesizarea inițială pe care o susține aceasta; null = sesizare de sine stătătoare.';

create index reports_supports_idx on public.reports (supports_report_id)
  where supports_report_id is not null;

-- Pe hartă (și în Realtime) apar doar sesizările inițiale confirmate.
drop policy "sent reports are readable by everyone" on public.reports;
create policy "sent reports are readable by everyone"
  on public.reports for select
  to anon, authenticated
  using (sent_at is not null and supports_report_id is null);

-- Sesizări confirmate, încă nerezolvate, dintr-o rază: candidații pentru „există
-- deja o sesizare aici”. Doar pentru server.
create function public.nearby_reports(
  lat double precision,
  lng double precision,
  categories public.report_category[],
  radius_m double precision,
  since timestamptz
)
returns table (id uuid, category public.report_category, distance_m double precision)
language sql
stable
set search_path = ''
as $$
  select r.id, r.category,
    extensions.st_distance(
      r.location,
      extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography
    ) as distance_m
  from public.reports r
  where r.sent_at is not null
    and r.supports_report_id is null
    and r.status <> 'resolved'
    and r.created_at >= since
    and r.category = any (categories)
    and extensions.st_dwithin(
      r.location,
      extensions.st_setsrid(extensions.st_makepoint(lng, lat), 4326)::extensions.geography,
      radius_m
    )
  order by distance_m
  limit 5;
$$;

revoke all on function public.nearby_reports from public, anon, authenticated;
grant execute on function public.nearby_reports to service_role;

-- Verificarea duplicatelor folosește și ea AI-ul, deci intră în aceleași limite.
alter table public.ai_requests drop constraint ai_requests_kind_check;
alter table public.ai_requests add constraint ai_requests_kind_check
  check (kind in ('category', 'text', 'duplicate'));
