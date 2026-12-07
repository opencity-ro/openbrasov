import { NextResponse, type NextRequest } from "next/server";

import {
  findByReference,
  ownerToken,
  photoPath,
  REPORT_PHOTOS_BUCKET,
  sameSecret,
} from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * „Înapoi” sau „Anulează” după ce emailul a fost pregătit: sesizarea încă
 * neconfirmată se șterge de la noi, cu tot cu poze și număr. Doar browserul
 * care a creat-o o poate șterge; una confirmată rămâne pe hartă.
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
  // Deja ștearsă (de exemplu, după 7 zile): nu mai e nimic de făcut.
  if (!link) return NextResponse.json({ ok: true }, { headers: NO_STORE });
  if (!sameSecret(ownerToken(link.reportId), token)) {
    return NextResponse.json({ ok: false }, { status: 404, headers: NO_STORE });
  }

  const { data: deleted, error } = await admin
    .from("reports")
    .delete()
    .eq("id", link.reportId)
    .is("sent_at", null)
    .select("id");
  if (error) return NextResponse.json({ ok: false }, { status: 500, headers: NO_STORE });
  if (!deleted?.length) {
    return NextResponse.json({ ok: false, reason: "sent" }, { status: 409, headers: NO_STORE });
  }
  await admin.storage
    .from(REPORT_PHOTOS_BUCKET)
    .remove([photoPath(link.reportId, "principala"), photoPath(link.reportId, "context")]);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
