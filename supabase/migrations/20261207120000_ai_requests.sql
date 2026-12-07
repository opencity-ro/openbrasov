-- Cererile către AI (categoria pozei și textul sesizării), pentru limite: pe
-- rețea, ca un singur om să nu consume tot, și pe zi, ca să rămânem în limita
-- gratuită. Ține doar amprenta adresei IP și tipul cererii.

create table public.ai_requests (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  kind text not null check (kind in ('category', 'text')),
  created_at timestamptz not null default now()
);

create index ai_requests_ip_created_idx on public.ai_requests (ip_hash, created_at desc);
create index ai_requests_created_idx on public.ai_requests (created_at desc);

alter table public.ai_requests enable row level security;
revoke all on table public.ai_requests from anon, authenticated;

comment on table public.ai_requests is
  'Cereri către AI (doar amprenta IP și tipul), pentru limite. Acces doar de pe server.';
