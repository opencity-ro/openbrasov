-- Sesizarea anulată nu se mai șterge pe loc: dacă emailul plecase totuși, copia
-- din Bcc o mai poate confirma. Fără copie, se șterge la 2 zile după anulare.

alter table public.reports add column cancelled_at timestamptz;
