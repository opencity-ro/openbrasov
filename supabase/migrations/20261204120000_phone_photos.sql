-- Pozele trimise de pe telefon prin codul QR.
--
-- Stau aici doar până le ia calculatorul (atunci se șterg) sau cel mult 15
-- minute. Bucketul nu are reguli de acces: îl citește și îl scrie doar
-- serverul, cu cheia de serviciu, după ce a verificat linkul de pe cod.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('poze-telefon', 'poze-telefon', false, 3145728, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Evidența încărcărilor, pentru limita pe rețea. Ține doar amprenta adresei IP.
create table public.phone_photo_uploads (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index phone_photo_uploads_ip_created_idx
  on public.phone_photo_uploads (ip_hash, created_at desc);

alter table public.phone_photo_uploads enable row level security;
revoke all on table public.phone_photo_uploads from anon, authenticated;

comment on table public.phone_photo_uploads is
  'Încărcări de poze de pe telefon (doar amprenta IP), pentru limite. Acces doar de pe server.';
