import { NextResponse, type NextRequest } from "next/server";

import {
  findByReference,
  ownerToken,
  sameSecret,
} from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * „Înapoi” sau „Anulează” după ce emailul a fost pregătit: sesizarea încă
 * neconfirmată se marchează anulată și rămâne ascunsă. Nu se șterge pe loc:
 * dacă emailul plecase totuși, copia din Bcc o confirmă, iar linkul cu poze din
 * email merge mai departe. Fără copie, se șterge după `CANCELLED_KEEP_DAYS`.
 * Doar browserul care a creat-o o poate anula; una confirmată rămâne pe hartă.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    reference?: unknown;
    token?: unknown;
  } | null;
  const reference = typeof body?.reference === "string" ? body.reference : "";
  const token = typeof body?.token === "string" ? body.token : "";

  const admin = createAdminClient();
  const link = await findByReference(admin, reference);
  // Deja ștearsă: nu mai e nimic de făcut.
  if (!link) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  if (!sameSecret(ownerToken(link.reportId), token)) {
    return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
  }

  const { data: cancelled, error } = await admin
    .from("reports")
    .update({ cancelled_at: new Date().toISOString() })
    .eq("id", link.reportId)
    .is("sent_at", null)
    .select("id");
  if (error) return NextResponse.json({ ok: false }, { status: 500, headers: NO_STORE });
  if (!cancelled?.length) {
    return NextResponse.json({ ok: false, reason: "sent" }, { status: 409, headers: NO_STORE });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
