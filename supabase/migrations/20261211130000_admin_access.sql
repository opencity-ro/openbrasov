-- Accesul panoului de administrare.
--
-- Rolul de admin stă în `app_metadata`, pe care doar serverul (cheia de
-- serviciu sau SQL-ul din Supabase) îl poate schimba; un utilizator nu și-l
-- poate da singur. Accesul cere în plus autentificarea în doi pași (`aal2`):
-- parola singură nu deschide nimic.

create function public.is_admin()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin'
     and coalesce(auth.jwt() ->> 'aal', '') = 'aal2';
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

comment on function public.is_admin() is
  'Adevărat doar pentru contul de admin, după autentificarea în doi pași.';

-- Jurnalul panoului: intrările, ieșirile și fiecare acțiune. Se scrie doar de
-- pe server; adminul îl poate citi.
create table public.admin_audit (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) <= 60),
  target text check (char_length(target) <= 200),
  ip_hash text,
  created_at timestamptz not null default now()
);

create index admin_audit_created_idx on public.admin_audit (created_at desc);

alter table public.admin_audit enable row level security;
revoke all on table public.admin_audit from anon, authenticated;
grant select on table public.admin_audit to authenticated;

create policy "the admin reads the audit log"
  on public.admin_audit for select
  to authenticated
  using ((select public.is_admin()));

comment on table public.admin_audit is
  'Jurnalul panoului de administrare. Scris doar de pe server, citit doar de admin.';

-- Încercările de intrare în panou, pentru blocarea după prea multe greșeli.
-- Ține doar amprenta adresei IP. `account` e adevărat când utilizatorul scris
-- era cel corect: greșelile acelea contează și pentru blocarea contului.
create table public.admin_login_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  ok boolean not null,
  account boolean not null default false,
  created_at timestamptz not null default now()
);

create index admin_login_attempts_ip_created_idx
  on public.admin_login_attempts (ip_hash, created_at desc);
create index admin_login_attempts_account_created_idx
  on public.admin_login_attempts (created_at desc)
  where account;

alter table public.admin_login_attempts enable row level security;
revoke all on table public.admin_login_attempts from anon, authenticated;

comment on table public.admin_login_attempts is
  'Încercări de intrare în panou (doar amprenta IP), pentru blocare. Acces doar de pe server.';
