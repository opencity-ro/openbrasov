import { createClient } from "@/lib/supabase/server";

/**
 * Copia datelor contului, ca fișier JSON (dreptul de acces și de portabilitate).
 *
 * Omul e luat din sesiune, iar fiecare citire trece prin regulile bazei, deci
 * nimeni nu poate descărca datele altcuiva. Fișierul nu se păstrează nicăieri:
 * se construiește la cerere și pleacă direct în browser.
 */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response(null, { status: 401 });

  const [{ data: profile, error: profileError }, { data: reports, error: reportsError }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, avatar_url, created_at, updated_at, onboarded_at")
        .eq("id", user.id)
        .maybeSingle(),
      supabase
        .from("reports")
        .select(
          "id, category, status, description, address, institution, created_at, updated_at, resolved_at",
        )
        .eq("author_id", user.id)
        .order("created_at"),
    ]);

  if (profileError || reportsError) {
    console.error("Datele contului nu au putut fi citite:", profileError ?? reportsError);
    return new Response(null, { status: 500 });
  }

  const exportedAt = new Date().toISOString();
  const data = {
    exportat_la: exportedAt,
    cont: {
      email: user.email ?? null,
      creat_la: user.created_at,
      ultima_conectare: user.last_sign_in_at ?? null,
      conectare_prin: user.app_metadata?.providers ?? [],
    },
    profil: profile
      ? {
          nume_afisat: profile.display_name,
          poza: profile.avatar_url,
          creat_la: profile.created_at,
          actualizat_la: profile.updated_at,
          confirmat_la: profile.onboarded_at,
        }
      : null,
    sesizari: reports ?? [],
  };

  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="open-brasov-date-${exportedAt.slice(0, 10)}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
