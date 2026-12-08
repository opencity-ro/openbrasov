import { NextResponse, type NextRequest } from "next/server";
import { Resend } from "resend";

import { SENDERS } from "@/lib/email/send";
import { isCopyAddress, referencesIn } from "@/lib/report/reference";
import { findByReference, markSent } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Copia emailului de sesizare, primită de Resend la adresa din CC
 * (`sesizari-trimise@openbrasov.ro`) și trimisă aici ca webhook semnat.
 * Numărul sesizării îl luăm din subiect, iar dacă omul l-a scos de acolo, din
 * text. Copia confirmă sesizarea la fel ca butonul „Da, am trimis”, apoi pleacă
 * mai departe în căsuța noastră (`REPORT_COPIES_TO`). Restul emailurilor
 * primite pe domeniu nu se ating.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const answer = (status: number) =>
  NextResponse.json({ ok: status < 300 }, { status, headers: NO_STORE });

/** Un email nu are de ce să poarte mai multe numere; peste atât nu căutăm. */
const MAX_REFERENCES = 3;

export async function POST(request: NextRequest) {
  const apiKey = process.env.RESEND_API_KEY;
  const webhookSecret = process.env.RESEND_WEBHOOK_SECRET;
  if (!apiKey || !webhookSecret) return answer(503);
  const resend = new Resend(apiKey);

  let event;
  try {
    event = resend.webhooks.verify({
      payload: await request.text(),
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret,
    });
  } catch {
    return answer(401);
  }
  if (event.type !== "email.received") return answer(200);

  const { email_id, to, cc, bcc, received_for, subject } = event.data;
  if (![...to, ...cc, ...bcc, ...received_for].some(isCopyAddress)) return answer(200);

  let references = referencesIn(subject ?? "");
  if (references.length === 0) {
    const { data: email } = await resend.emails.receiving.get(email_id);
    references = referencesIn(email?.text ?? email?.html ?? "");
  }
  references = references.slice(0, MAX_REFERENCES);
  if (references.length === 0) return answer(200);

  const admin = createAdminClient();
  let known = false;
  for (const reference of references) {
    const link = await findByReference(admin, reference);
    if (!link) continue;
    known = true;
    // Eroare la bază: Resend reîncearcă webhookul mai târziu.
    if (!(await markSent(admin, link.reportId))) return answer(500);
  }

  const copiesTo = process.env.REPORT_COPIES_TO;
  if (known && copiesTo) {
    const { error } = await resend.emails.receiving.forward(
      { emailId: email_id, to: copiesTo, from: SENDERS.reports },
      // Același email primit de două ori (o reîncercare) pleacă o singură dată.
      { idempotencyKey: `copie-${email_id}` },
    );
    if (error) console.error("Copia sesizării nu a putut fi redirecționată:", error.message);
  }
  return answer(200);
}
