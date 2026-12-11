-- ---------------------------------------------------------------------------
-- Categoria pentru zăpadă și gheață
--
-- Străzile și trotuarele nedeszăpezite, poleiul și țurțurii nu aveau unde să
-- intre: nu sunt gropi, nici gunoi. Deszăpezirea ține de serviciul de
-- salubrizare al Primăriei, deci are categoria ei.
-- ---------------------------------------------------------------------------

alter type public.report_category add value if not exists 'snow_ice'
  after 'sidewalk';
