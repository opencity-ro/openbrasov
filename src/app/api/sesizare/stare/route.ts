import { NextResponse, type NextRequest } from "next/server";

import { findByReference, ownerToken, sameSecret } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A ajuns copia emailului? Ecranul de trimitere întreabă din câteva în câteva
 * secunde, ca sesizarea să se confirme singură, fără butonul „Da, am trimis”.
 * Răspunde doar browserului care a creat sesizarea (`token`).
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
  if (!link || !sameSecret(ownerToken(link.reportId), token)) {
    return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
  }
  const { data } = await admin.from("reports").select("sent_at").eq("id", link.reportId).single();
  return NextResponse.json({ ok: true, sent: Boolean(data?.sent_at) }, { headers: NO_STORE });
}
