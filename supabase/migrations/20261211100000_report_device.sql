-- Dispozitivul de pe care a plecat sesizarea.
--
-- Browserul primește la prima sesizare o cheie aleatorie (cookie `ob_dispozitiv`,
-- doar pentru server). Aici ajunge doar amprenta ei HMAC, niciodată cheia. Când
-- omul se conectează pe același dispozitiv, sesizările fără autor plecate de pe
-- el se leagă de contul lui.

alter table public.report_links add column device_hash text;

create index report_links_device_hash_idx on public.report_links (device_hash)
  where device_hash is not null;
