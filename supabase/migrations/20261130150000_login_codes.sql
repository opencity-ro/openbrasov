-- Codurile de conectare trimise pe email.
--
-- Codul în clar nu ajunge niciodată aici: păstrăm doar amprenta lui (HMAC),
-- deci nici cineva cu acces la tabel nu poate intra în contul altuia. Același
-- tabel ține și evidența cererilor, pentru limitele pe adresă și pe rețea.
--
-- Nu are reguli de acces pentru vizitatori sau utilizatori: îl citește și îl
-- scrie doar serverul, cu cheia de serviciu.

create table public.login_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  -- Amprenta adresei IP, nu adresa însăși: ajunge pentru limite, nu identifică pe nimeni.
  ip_hash text,
  attempts smallint not null default 0,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index login_codes_email_created_idx on public.login_codes (email, created_at desc);
create index login_codes_ip_created_idx on public.login_codes (ip_hash, created_at desc);

alter table public.login_codes enable row level security;
revoke all on table public.login_codes from anon, authenticated;

comment on table public.login_codes is
  'Coduri de conectare (doar amprenta lor) și evidența cererilor, pentru limite. Acces doar de pe server.';
