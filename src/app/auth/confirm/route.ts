import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { claimDeviceReports } from "@/lib/report/device";
import { createClient } from "@/lib/supabase/server";

/**
 * Linkul din emailul de conectare. Poartă un token de unică folosință, pe care
 * Supabase îl schimbă aici într-o sesiune.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && (type === "email" || type === "magiclink")) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) {
      if (data.user) await claimDeviceReports(data.user.id);
      return NextResponse.redirect(`${origin}/harta`);
    }
  }

  return NextResponse.redirect(`${origin}/autentificare?eroare=link`);
}
