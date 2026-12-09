import { NextResponse, type NextRequest } from "next/server";

import { inServiceArea } from "@/lib/geo/area";
import { resolveAddress } from "@/lib/geo/reverse-geocode";
import { takeAiTurn, writeProblem } from "@/lib/report/ai";
import { DESCRIPTION_MAX, detailsProblem, knownDetails, TEXT_MAX } from "@/lib/report/details";
import { composeLetter, templateProblem } from "@/lib/report/letter";
import { REPORT_CATEGORIES } from "@/lib/reports/categories";

/**
 * Textul sesizării, în două feluri de cereri:
 *
 * - fără `problem` (pasul 2): partea despre problemă (faptele și efectul), din
 *   categorie, bife și descriere. O scrie AI-ul; fără el (limită, pană, text
 *   respins), o scrie șablonul, în același stil. Poza și locul nu trec pe aici.
 * - cu `problem` (pasul 4): partea despre problemă, așa cum a lăsat-o omul,
 *   intră în scrisoare, cu adresa locului, legea și cererea. Fără AI.
 *
 * Legile nu trec pe aici: le pune pagina, din tabelul nostru.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = () => NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });

const SPOT_MAX = 120;

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail();

  const category = REPORT_CATEGORIES.find((key) => key === form.get("category"));
  if (!category) return fail();

  const problem = form.get("problem");
  if (typeof problem === "string") {
    const spot = String(form.get("spot") ?? "").trim();
    const point = {
      latitude: Number(form.get("latitude")),
      longitude: Number(form.get("longitude")),
    };
    if (!problem.trim() || problem.length > TEXT_MAX || spot.length > SPOT_MAX) return fail();
    if (
      !Number.isFinite(point.latitude) ||
      !Number.isFinite(point.longitude) ||
      !inServiceArea(point)
    ) {
      return fail();
    }
    const { label, kind } = await resolveAddress(point.latitude, point.longitude);
    return NextResponse.json(
      {
        ok: true,
        text: composeLetter(category, { label, kind, spot: spot || null, point }, problem),
      },
      { headers: NO_STORE },
    );
  }

  const description = String(form.get("description") ?? "").trim();
  if (description.length > DESCRIPTION_MAX) return fail();
  const details = knownDetails(category, form.getAll("detail").map(String));
  // Pe server nu știm cât de sigur a fost AI-ul; cerem doar ce trebuie mereu.
  if (detailsProblem({ category, details, description, sure: true })) return fail();

  const written = (await takeAiTurn("text"))
    ? await writeProblem({ category, details, description })
    : null;
  return NextResponse.json(
    {
      ok: true,
      problem: written ?? templateProblem(category, details, description),
      ai: written !== null,
    },
    { headers: NO_STORE },
  );
}
