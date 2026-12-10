import { after, NextResponse, type NextRequest } from "next/server";

import { isSignedWebhook } from "@/lib/email/webhook";
import { notifyTeam } from "@/lib/report/notify";
import { referenceFromProof } from "@/lib/report/reference";
import { findByReference, markSent } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Copia emailului de sesizare, primită de Resend la adresa de dovadă din BCC
 * (`sesizare-<id>@openbrasov.ro`) și anunțată aici printr-un webhook semnat.
 * Webhookul aduce doar adresele și subiectul; conținutul emailului (cu numele
 * și domiciliul omului) nu îl cerem niciodată. Copia confirmă sesizarea la fel
 * ca butonul „Da, am trimis”.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const answer = (status: number) =>
  NextResponse.json({ ok: status < 300 }, { status, headers: NO_STORE });

/** Un email nu are de ce să poarte mai multe adrese de dovadă; peste atât nu ne uităm. */
const MAX_PROOFS = 3;

type Received = {
  type?: string;
  data?: { to?: string[]; cc?: string[]; bcc?: string[]; received_for?: string[] };
};

export async function POST(request: NextRequest) {
  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) return answer(503);

  const payload = await request.text();
  const header = (name: string) =>
    request.headers.get(`webhook-${name}`) ?? request.headers.get(`svix-${name}`) ?? "";
  const signed = isSignedWebhook(
    payload,
    { id: header("id"), timestamp: header("timestamp"), signature: header("signature") },
    secret,
  );
  if (!signed) return answer(401);

  const event = JSON.parse(payload) as Received;
  if (event.type !== "email.received" || !event.data) return answer(200);

  const { to = [], cc = [], bcc = [], received_for = [] } = event.data;
  const references = [
    ...new Set(
      [...received_for, ...bcc, ...to, ...cc]
        .map(referenceFromProof)
        .filter((reference) => reference !== null),
    ),
  ].slice(0, MAX_PROOFS);

  const admin = createAdminClient();
  for (const reference of references) {
    const link = await findByReference(admin, reference);
    if (!link) continue;
    // Eroare la bază: Resend reîncearcă webhookul mai târziu.
    if (!(await markSent(admin, link.reportId))) return answer(500);
    // Emailul de confirmare către echipă pleacă o singură dată, oricine confirmă primul.
    after(() => notifyTeam(admin, link.reportId, "confirmed"));
  }
  return answer(200);
}
