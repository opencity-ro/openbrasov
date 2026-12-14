import { after, NextResponse, type NextRequest } from "next/server";

import { notifyTeam } from "@/lib/report/notify";
import { proofAddress } from "@/lib/report/reference";
import { findByReference, markSent, ownerToken, sameSecret } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * A ajuns copia emailului? Ecranul de trimitere întreabă din câteva în câteva
 * secunde, ca sesizarea să se confirme singură când ajunge copia din BCC.
 * Răspunde doar browserului care a creat sesizarea (`token`).
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * Local, webhookul Resend nu ajunge (el sună doar site-ul live), așa că în dev
 * întrebăm noi Resend dacă a sosit copia la adresa de dovadă. Pe live, doar
 * webhookul confirmă. Cere `RESEND_API_KEY` în `.env.local`; fără ea, nimic.
 */
async function copyArrivedLocally(reference: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (process.env.NODE_ENV !== "development" || !key) return false;
  const to = encodeURIComponent(proofAddress(reference));
  const list = await fetch(`https://api.resend.com/emails/receiving?limit=1&to=${to}`, {
    headers: { Authorization: `Bearer ${key}` },
    cache: "no-store",
  })
    .then((response) => (response.ok ? response.json() : null))
    .catch(() => null);
  return Array.isArray(list?.data) && list.data.length > 0;
}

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
  let sent = Boolean(data?.sent_at);
  if (!sent && (await copyArrivedLocally(reference)) && (await markSent(admin, link.reportId))) {
    sent = true;
    after(() => notifyTeam(admin, link.reportId, "confirmed"));
  }
  return NextResponse.json({ ok: true, sent }, { headers: NO_STORE });
}
