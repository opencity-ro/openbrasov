import { NextResponse, type NextRequest } from "next/server";

import { inServiceArea } from "@/lib/geo/area";
import { resolveAddress } from "@/lib/geo/reverse-geocode";
import { takeAiTurn, writeProblem } from "@/lib/report/ai";
import { DESCRIPTION_MAX, detailsProblem, knownDetails } from "@/lib/report/details";
import { composeLetter, looksLikeText, templateProblem } from "@/lib/report/letter";
import { REPORT_CATEGORIES } from "@/lib/reports/categories";
import { photoDataUrl, readPhoto } from "@/lib/server/photo-upload";

/**
 * Textul sesizării, întreg: trei paragrafe, ca o scrisoare către instituție.
 * Partea despre problemă (faptele și efectul) o scrie AI-ul din categorie,
 * bife și descriere; fără el (limită, pană, text respins), o scrie șablonul,
 * în același stil, și se uită la prima poză, dacă există, ca să scrie ce se
 * vede în ea. Adresa locului, legea și cererea le pune scheletul, din
 * tabelele noastre, niciodată AI-ul.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = () => NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });

const SPOT_MAX = 120;

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail();

  const category = REPORT_CATEGORIES.find((key) => key === form.get("category"));
  if (!category) return fail();

  const spot = String(form.get("spot") ?? "").trim();
  const point = {
    latitude: Number(form.get("latitude")),
    longitude: Number(form.get("longitude")),
  };
  if (
    spot.length > SPOT_MAX ||
    !Number.isFinite(point.latitude) ||
    !Number.isFinite(point.longitude) ||
    !inServiceArea(point)
  ) {
    return fail();
  }

  const description = String(form.get("description") ?? "").trim();
  if (description.length > DESCRIPTION_MAX) return fail();
  const details = knownDetails(category, form.getAll("detail").map(String));
  // Pe server nu știm cât de sigur a fost AI-ul; cerem doar ce trebuie mereu.
  if (detailsProblem({ category, details, description, sure: true })) return fail();
  // Poza e opțională: o sesizare se poate face și fără ea.
  const photo = await readPhoto(form.get("photo"));

  // Fără poză, bife sau descriere cu sens, AI-ul n-are ce scrie: nu consumă din limită.
  const material = photo !== null || details.length > 0 || looksLikeText(description);

  const [written, { label, kind }] = await Promise.all([
    (material ? takeAiTurn("text") : Promise.resolve(false)).then((allowed) =>
      allowed
        ? writeProblem(
            {
              category,
              details,
              description,
              photo: photo ? photoDataUrl(photo) : null,
            },
            form.get("again") === "1",
          )
        : null,
    ),
    resolveAddress(point.latitude, point.longitude),
  ]);
  const problem = written ?? templateProblem(category, details, description);
  return NextResponse.json(
    {
      ok: true,
      text: composeLetter(
        category,
        { label, kind, spot: spot || null, point },
        problem,
        written !== null,
        details,
      ),
      ai: written !== null,
    },
    { headers: NO_STORE },
  );
}
