import { NextResponse, type NextRequest } from "next/server";

import { inServiceArea } from "@/lib/geo/area";
import { resolveAddress } from "@/lib/geo/reverse-geocode";
import { composeReport, takeAiTurn, writeProblem, type ReportInput } from "@/lib/report/ai";
import { DESCRIPTION_MAX, detailsProblem, knownDetails } from "@/lib/report/details";
import { REPORT_CATEGORIES } from "@/lib/reports/categories";

/**
 * Textul sesizării, din ce a ales omul: categoria, bifele, descrierea și locul.
 * Poza nu trece pe aici: textul spune doar ce a confirmat omul. Îl scrie AI-ul;
 * fără el (limită, pană, text respins) iese textul din șablon, deci omul
 * primește mereu un text. Legile nu trec pe aici: le pune pagina, din tabelul nostru.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = () => NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });

const SPOT_MAX = 120;

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail();

  const category = REPORT_CATEGORIES.find((key) => key === form.get("category"));
  const description = String(form.get("description") ?? "").trim();
  const spot = String(form.get("spot") ?? "").trim();
  const point = {
    latitude: Number(form.get("latitude")),
    longitude: Number(form.get("longitude")),
  };
  if (!category || description.length > DESCRIPTION_MAX || spot.length > SPOT_MAX) {
    return fail();
  }
  if (
    !Number.isFinite(point.latitude) ||
    !Number.isFinite(point.longitude) ||
    !inServiceArea(point)
  ) {
    return fail();
  }

  const details = knownDetails(category, form.getAll("detail").map(String));
  // Pe server nu știm cât de sigur a fost AI-ul; cerem doar ce trebuie mereu.
  if (detailsProblem({ category, details, description, sure: true })) return fail();

  const { label } = await resolveAddress(point.latitude, point.longitude);
  const input: ReportInput = {
    category,
    details,
    description,
    address: spot && spot !== label ? `${spot}, ${label}` : label,
  };

  const problem = (await takeAiTurn("text")) ? await writeProblem(input) : null;
  return NextResponse.json(
    { ok: true, text: composeReport(input, problem), ai: problem !== null },
    { headers: NO_STORE },
  );
}
