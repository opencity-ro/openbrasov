-- ---------------------------------------------------------------------------
-- Lucrările de pe drum și clădirile periculoase
--
-- Săpăturile neastupate și lucrările nesemnalizate nu țin de autorizația de
-- construire, iar fațadele care cad nu sunt doar la monumente: fiecare are
-- instituțiile și legea ei, deci categoria ei.
-- ---------------------------------------------------------------------------

alter type public.report_category add value if not exists 'roadworks'
  after 'snow_ice';

alter type public.report_category add value if not exists 'unsafe_building'
  after 'commercial_space';
