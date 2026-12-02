-- Adresele ținute minte se scriu acum altfel: codul locului e scurt („MJC7+V2"),
-- iar un punct de lângă stradă, dar nu pe ea, primește „Lângă …". Tabelul e
-- doar o memorie a răspunsurilor, deci îl golim: fiecare punct se recalculează
-- la prima cerere, cu regulile noi.
delete from public.geocoded_addresses;
