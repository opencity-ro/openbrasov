import { NextResponse, type NextRequest } from "next/server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Landing point for magic links and for the Google redirect. Supabase sends the
 * visitor here with a one-time code, which is exchanged for a session cookie.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/harta";

  if (!code) {
    return NextResponse.redirect(`${origin}/autentificare?eroare=link`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    return NextResponse.redirect(`${origin}/autentificare?eroare=link`);
  }

  // Google legat din nou după o deconectare: poza revine în profil, dacă lipsește.
  const user = data.user;
  const avatar = user?.user_metadata?.avatar_url;
  if (user && typeof avatar === "string" && avatar.startsWith("https://")) {
    await createAdminClient()
      .from("profiles")
      .update({ avatar_url: avatar })
      .eq("id", user.id)
      .is("avatar_url", null);
  }

  // Only same-site paths are honoured, so a crafted link cannot bounce the
  // visitor to another host while carrying a fresh session.
  // "//host" and "/\host" would both be another site for the browser.
  const destination = /^\/(?![/\\])/.test(next) ? next : "/harta";
  return NextResponse.redirect(`${origin}${destination}`);
}
