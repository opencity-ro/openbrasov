import { NextResponse, type NextRequest } from "next/server";

import { findByReference, ownerToken, sameSecret } from "@/lib/report/submission";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Nota pentru textul scris de AI, de la 1 la 5 stele. Doar browserul care a
 * creat sesizarea o poate da (`token`) și doar când textul e chiar de la AI;
 * o notă nouă o înlocuiește pe cea veche.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (status: number) => NextResponse.json({ ok: false }, { status, headers: NO_STORE });

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    reference?: unknown;
    token?: unknown;
    rating?: unknown;
  } | null;
  const reference = typeof body?.reference === "string" ? body.reference.slice(0, 40) : "";
  const token = typeof body?.token === "string" ? body.token.slice(0, 64) : "";
  const rating = body?.rating;
  if (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5) {
    return fail(400);
  }

  const admin = createAdminClient();
  const link = await findByReference(admin, reference);
  if (!link || !sameSecret(ownerToken(link.reportId), token)) return fail(404);

  const { data, error } = await admin
    .from("report_details")
    .update({ ai_rating: rating, ai_rated_at: new Date().toISOString() })
    .eq("report_id", link.reportId)
    .eq("text_author", "ai")
    .select("report_id");
  if (error) return fail(500);
  if (!data?.length) return fail(409);
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
