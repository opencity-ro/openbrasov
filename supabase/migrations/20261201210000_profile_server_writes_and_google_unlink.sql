-- Profilul se scrie doar de pe server.
--
-- Numele afișat trece prin regulile de pe server (lungime, semne permise,
-- cuvinte interzise). Cu dreptul de scriere direct pe tabel, oricine și-ar fi
-- putut schimba numele prin API cu propria sesiune, ocolind regulile. Citirea
-- propriului profil rămâne neschimbată.
drop policy "profiles are editable by their owner" on public.profiles;
revoke insert, update, delete on table public.profiles from anon, authenticated;

-- Deconectarea contului Google de la un cont Open Brașov.
--
-- `unlinkIdentity` din Supabase cere cel puțin două identități, dar cine a intrat
-- doar cu Google are una singură. Conectarea cu cod sau link pe email merge
-- pentru orice cont, deci contul rămâne accesibil și fără Google. La următoarea
-- conectare cu Google pe aceeași adresă, Supabase leagă din nou identitatea de
-- același cont (găsește utilizatorul după adresă), nu face unul nou.
--
-- Pleacă și datele venite de la Google: poza și numele din metadate. Numele
-- afișat ales în profil rămâne.
create function public.unlink_google_identity(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from auth.identities where user_id = target and provider = 'google';

  update auth.users
  set
    raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb)
      || jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)
      - array['avatar_url', 'picture', 'full_name', 'name', 'iss', 'sub', 'provider_id', 'custom_claims'],
    updated_at = now()
  where id = target;

  update public.profiles set avatar_url = null where id = target;
end;
$$;

comment on function public.unlink_google_identity (uuid) is
  'Scoate identitatea Google și datele venite de la Google. Doar pentru server (cheia de serviciu).';

revoke all on function public.unlink_google_identity (uuid) from public, anon, authenticated;
grant execute on function public.unlink_google_identity (uuid) to service_role;
