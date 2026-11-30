-- Harta se actualizează singură: schimbările din tabelul de sesizări pleacă spre
-- browsere prin Supabase Realtime. Abonamentul respectă regulile de acces ale
-- tabelului, iar sesizările sunt deja publice la citire (vezi politica
-- "reports are readable by everyone"), deci nu se deschide nimic nou.
alter publication supabase_realtime add table public.reports;
