import { after, NextResponse, type NextRequest } from "next/server";

import { notifyTeam } from "@/lib/report/notify";
import { findByReference, markSent, ownerToken, sameSecret } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * „Da, am trimis”: sesizarea iese pe hartă. Doar browserul care a creat-o are
 * dovada (`token`). Poate fi deja confirmată de copia din BCC; atunci nu schimbă nimic.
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

  if (!(await markSent(admin, link.reportId)))
    return NextResponse.json({ ok: false }, { status: 500, headers: NO_STORE });
  after(() => notifyTeam(admin, link.reportId));
  return NextResponse.json({ ok: true, id: link.reportId }, { headers: NO_STORE });
}
