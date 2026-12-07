import { NextResponse, type NextRequest } from "next/server";

import { guessCategory, takeAiTurn } from "@/lib/report/ai";
import { photoDataUrl, readPhoto } from "@/lib/server/photo-upload";

/**
 * Ce problemă se vede în poză. Răspunsul e doar o propunere: omul o vede și o
 * poate schimba. Fără AI (limită, pană), `category` e `null` și alege omul.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  const photo = await readPhoto(form?.get("photo"));
  if (!photo) return NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });

  const guess = (await takeAiTurn("category")) ? await guessCategory(photoDataUrl(photo)) : null;
  return NextResponse.json(
    { ok: true, category: guess?.category ?? null, confidence: guess?.confidence ?? 0 },
    { headers: NO_STORE },
  );
}
