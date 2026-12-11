import { NextResponse, type NextRequest } from "next/server";
import sharp from "sharp";

import { inServiceArea } from "@/lib/geo/area";
import { sameProblem, takeAiTurn } from "@/lib/report/ai";
import { DESCRIPTION_MAX, knownDetails } from "@/lib/report/details";
import {
  clearlySame,
  type DuplicateMatch,
  radiusFor,
  rankCandidates,
  relatedCategories,
  SINCE_DAYS,
} from "@/lib/report/duplicate";
import { formatReference } from "@/lib/report/reference";
import { photoPath, REPORT_PHOTOS_BUCKET } from "@/lib/report/submission";
import { REPORT_CATEGORIES, type ReportCategory } from "@/lib/reports/categories";
import { readPhoto } from "@/lib/server/photo-upload";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Există deja o sesizare pentru aceeași problemă? Se întreabă după categorie,
 * loc și bife, înainte de scrierea textului. Răspunsul e doar o propunere:
 * omul alege dacă o susține pe cea existentă sau trimite una separată.
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = () => NextResponse.json({ ok: false }, { status: 400, headers: NO_STORE });
const none = () => NextResponse.json({ ok: true, match: null }, { headers: NO_STORE });

/** Cât de mare vede AI-ul fiecare poză: destul pentru comparat, puțin de trimis. */
const AI_PHOTO_SIZE = 512;
const COMPARED = 3;

const small = async (bytes: Uint8Array | ArrayBuffer) =>
  `data:image/jpeg;base64,${(
    await sharp(Buffer.from(bytes as ArrayBuffer))
      .resize(AI_PHOTO_SIZE, AI_PHOTO_SIZE, { fit: "inside" })
      .jpeg({ quality: 75 })
      .toBuffer()
  ).toString("base64")}`;

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail();

  const category = REPORT_CATEGORIES.find((key) => key === form.get("category"));
  const point = {
    latitude: Number(form.get("latitude")),
    longitude: Number(form.get("longitude")),
  };
  if (
    !category ||
    !Number.isFinite(point.latitude) ||
    !Number.isFinite(point.longitude) ||
    !inServiceArea(point)
  ) {
    return fail();
  }
  const description = String(form.get("description") ?? "").trim();
  if (description.length > DESCRIPTION_MAX) return fail();
  const checks = knownDetails(category, form.getAll("detail").map(String));
  const photo = form.get("photo") ? await readPhoto(form.get("photo")) : null;
  if (form.get("photo") && !photo) return fail();

  const admin = createAdminClient();
  const { data: nearby, error } = await admin.rpc("nearby_reports", {
    lat: point.latitude,
    lng: point.longitude,
    categories: relatedCategories(category),
    radius_m: radiusFor(category),
    since: new Date(Date.now() - SINCE_DAYS * 86_400_000).toISOString(),
  });
  if (error) console.error("Sesizările din apropiere nu au putut fi căutate:", error.message);
  const found = (nearby ?? []) as { id: string; category: ReportCategory; distance_m: number }[];
  if (found.length === 0) return none();

  const ids = found.map((row) => row.id);
  const [{ data: details }, { data: reports }] = await Promise.all([
    admin
      .from("report_details")
      .select("report_id, checks, short_description")
      .in("report_id", ids),
    admin
      .from("public_reports")
      .select("id, address, created_at, has_photo, latitude, longitude")
      .in("id", ids),
  ]);
  const candidates = rankCandidates(
    { category, checks },
    found.map((row) => {
      const detail = details?.find((item) => item.report_id === row.id);
      const report = reports?.find((item) => item.id === row.id);
      return {
        id: row.id,
        category: row.category,
        distance: row.distance_m,
        checks: (detail?.checks ?? []) as string[],
        description: (detail?.short_description ?? "") as string,
        address: (report?.address ?? "") as string,
        createdAt: (report?.created_at ?? "") as string,
        hasPhoto: report?.has_photo === true,
        latitude: Number(report?.latitude),
        longitude: Number(report?.longitude),
      };
    }),
  ).slice(0, COMPARED);

  // AI-ul compară pozele, bifele și descrierile; fără el, doar regula strictă.
  let chosen: (typeof candidates)[number] | undefined;
  const index = (await takeAiTurn("duplicate"))
    ? await sameProblem(
        { category, checks, description, photo: photo ? await small(photo.bytes) : null },
        await Promise.all(
          candidates.map(async (candidate) => {
            const { data: file } = candidate.hasPhoto
              ? await admin.storage
                  .from(REPORT_PHOTOS_BUCKET)
                  .download(photoPath(candidate.id, "principala"))
              : { data: null };
            return {
              category: candidate.category,
              checks: candidate.checks,
              description: candidate.description,
              photo: file ? await small(await file.arrayBuffer()) : null,
            };
          }),
        ),
      ).catch(() => null)
    : null;
  if (index === null)
    chosen = candidates.find((candidate) => clearlySame({ category, checks }, candidate));
  else chosen = candidates[index];
  if (!chosen) return none();

  const [{ data: link }, { count }] = await Promise.all([
    admin.from("report_links").select("number, pin").eq("report_id", chosen.id).maybeSingle(),
    admin
      .from("reports")
      .select("id", { count: "exact", head: true })
      .eq("supports_report_id", chosen.id)
      .not("sent_at", "is", null),
  ]);
  if (!link) return none();
  const match: DuplicateMatch = {
    reference: formatReference(link.number, link.pin),
    category: chosen.category,
    address: chosen.address,
    createdAt: chosen.createdAt,
    latitude: chosen.latitude,
    longitude: chosen.longitude,
    supporters: count ?? 0,
  };
  return NextResponse.json({ ok: true, match }, { headers: NO_STORE });
}
