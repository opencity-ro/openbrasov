import "server-only";

import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";

import { env } from "@/lib/env";

/**
 * Clientul pentru datele publice, fără cookie-uri și fără sesiune.
 *
 * Citirea sesizărilor nu depinde de cine se uită: vederea publică arată la fel
 * pentru oricine. Fără cookie-uri, paginile care o folosesc pot fi generate o
 * dată și servite din cache, în loc să fie făcute din nou la fiecare click.
 */
let client: SupabaseClient | null = null;

export function createPublicClient(): SupabaseClient {
  client ??= createSupabaseClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  return client;
}
