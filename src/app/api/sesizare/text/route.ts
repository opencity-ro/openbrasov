import { NextResponse, type NextRequest } from "next/server";

import { inServiceArea } from "@/lib/geo/area";
import { resolveAddress } from "@/lib/geo/reverse-geocode";
import { composeReport, takeAiTurn, writeProblem } from "@/lib/report/ai";
import { DESCRIPTION_MAX, detailsProblem, knownDetails, TEXT_MAX } from "@/lib/report/details";
import { REPORT_CATEGORIES } from "@/lib/reports/categories";

/**
 * Textul sesizării, în două feluri de cereri:
 *
 * - fără `problem` (pasul 2): AI-ul scrie paragraful despre problemă din
 *   categorie, bife și descriere. Poza și locul nu trec pe aici. Fără AI
 *   (limită, pană, text respins), `problem` vine `null` și omul o scrie el.
 * - cu `problem` (pasul 4): paragraful, așa cum l-a lăsat omul, intră în
 *   scheletul sesizării, cu adresa locului. Aici nu lucrează AI-ul.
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
    const { label } = await resolveAddress(point.latitude, point.longitude);
    const address = spot && spot !== label ? `${spot}, ${label}` : label;
    return NextResponse.json(
      { ok: true, text: composeReport({ category, address }, problem, form.get("photos") === "1") },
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
  return NextResponse.json({ ok: true, problem: written }, { headers: NO_STORE });
}
