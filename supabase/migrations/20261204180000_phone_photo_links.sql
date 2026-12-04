-- Câte poze au plecat prin fiecare link de pe codul QR: cel mult două, cât încap
-- într-o sesizare. Linkul nu ajunge în bază; rămâne doar amprenta lui.

alter table public.phone_photo_uploads add column link_hash text;

create index phone_photo_uploads_link_idx
  on public.phone_photo_uploads (link_hash, id)
  where link_hash is not null;

comment on column public.phone_photo_uploads.link_hash is
  'Amprenta (HMAC) linkului prin care a plecat poza, pentru limita de două poze pe link.';
