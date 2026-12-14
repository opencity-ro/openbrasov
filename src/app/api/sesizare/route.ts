import { after, NextResponse, type NextRequest } from "next/server";

import { fingerprint } from "@/lib/auth/login-code";
import { isHuman } from "@/lib/auth/turnstile";
import { TURNSTILE_FIELD } from "@/lib/auth/turnstile-field";
import { inServiceArea } from "@/lib/geo/area";
import { resolveAddress } from "@/lib/geo/reverse-geocode";
import {
  CATEGORY_SOURCES,
  DESCRIPTION_MAX,
  knownDetails,
  TEXT_MAX,
  TEXT_MIN,
} from "@/lib/report/details";
import { claimDeviceReports, currentDevice } from "@/lib/report/device";
import { looksLikeName, NAME_MAX } from "@/lib/report/petitioner";
import { notifyTeam } from "@/lib/report/notify";
import { formatReference } from "@/lib/report/reference";
import {
  findByReference,
  mayCreate,
  newCode,
  newPin,
  ownerToken,
  photoPath,
  removeExpired,
  REPORT_PHOTOS_BUCKET,
} from "@/lib/report/submission";
import { REPORT_CATEGORIES } from "@/lib/reports/categories";
import { recipients } from "@/lib/reports/routing";
import { readPhoto } from "@/lib/server/photo-upload";
import { requestIp } from "@/lib/server/request-ip";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Sesizarea gata de trimis: textul, locul și pozele ajung la noi, primesc un
 * număr și un link de poze, dar rămân ascunse până omul confirmă că a trimis
 * emailul. Domiciliul omului nu trece pe aici: stă doar în emailul lui. Numele
 * și felul în care s-a ajuns la text (categoria de la AI sau de la om, bifele,
 * textul inițial) se păstrează intern, pentru echipă (`report_details`).
 */

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (status: number, reason?: string) =>
  NextResponse.json({ ok: false, reason }, { status, headers: NO_STORE });

const SPOT_MAX = 120;

export async function POST(request: NextRequest) {
  const form = await request.formData().catch(() => null);
  if (!form) return fail(400);

  const ip = await requestIp();
  if (!(await isHuman(String(form.get(TURNSTILE_FIELD) ?? ""), ip, "report"))) {
    return fail(403, "bot");
  }

  const category = REPORT_CATEGORIES.find((key) => key === form.get("category"));
  const text = String(form.get("text") ?? "").trim();
  const spot = String(form.get("spot") ?? "").trim();
  const point = {
    latitude: Number(form.get("latitude")),
    longitude: Number(form.get("longitude")),
  };
  // Poza e opțională; poza de context vine doar împreună cu ea.
  const photo = form.get("photo") ? await readPhoto(form.get("photo")) : null;
  const context = form.get("context") ? await readPhoto(form.get("context")) : null;
  // Pentru echipă: aceleași reguli ca în pagină.
  const first = String(form.get("first") ?? "").trim();
  const last = String(form.get("last") ?? "").trim();
  const source = CATEGORY_SOURCES.find((key) => key === form.get("category_source"));
  const aiCategory = form.get("ai_category")
    ? REPORT_CATEGORIES.find((key) => key === form.get("ai_category"))
    : null;
  const checks = category ? knownDetails(category, form.getAll("check").map(String)) : [];
  const shortDescription = String(form.get("short_description") ?? "").trim();
  const textAuthor = form.get("text_author");
  const originalText = String(form.get("original_text") ?? "").trim();
  // Timpii măsurați în pagină, doar pentru statistici: o valoare ciudată se pierde, nu oprește sesizarea.
  const duration = (name: string, max: number) => {
    const value = Number(form.get(name) ?? NaN);
    return Number.isInteger(value) && value >= 0 && value <= max ? value : null;
  };
  // Sesizarea pe care o susține aceasta, dacă omul a ales asta la „există deja”.
  const supports = String(form.get("supports") ?? "").trim();
  if (
    form.get("agreed") !== "1" ||
    !category ||
    !source ||
    aiCategory === undefined ||
    (source === "ai_changed") !== Boolean(aiCategory) ||
    (textAuthor !== "ai" && textAuthor !== "template") ||
    !originalText ||
    originalText.length > TEXT_MAX ||
    shortDescription.length > DESCRIPTION_MAX ||
    first.length < 2 ||
    last.length < 2 ||
    first.length > NAME_MAX ||
    last.length > NAME_MAX ||
    !looksLikeName(first) ||
    !looksLikeName(last) ||
    (form.get("photo") && !photo) ||
    (form.get("context") && (!context || !photo)) ||
    text.length < TEXT_MIN ||
    text.length > TEXT_MAX ||
    spot.length > SPOT_MAX ||
    supports.length > 40 ||
    !Number.isFinite(point.latitude) ||
    !Number.isFinite(point.longitude) ||
    !inServiceArea(point)
  ) {
    return fail(400);
  }

  const admin = createAdminClient();
  const ipHash = fingerprint("ip", ip ?? "necunoscut");
  if (!(await mayCreate(admin, ipHash))) return fail(429, "limit");
  await removeExpired(admin).catch((error: unknown) => {
    console.error("Curățenia sesizărilor neconfirmate a eșuat:", error);
  });

  const {
    data: { user },
  } = await (await createClient()).auth.getUser();
  const device = await currentDevice(true);
  const { label } = await resolveAddress(point.latitude, point.longitude);
  // Se leagă doar de o sesizare inițială confirmată; altfel pleacă de sine stătătoare.
  const original = supports ? await findByReference(admin, supports) : null;
  const { data: supported } = original
    ? await admin
        .from("reports")
        .select("id")
        .eq("id", original.reportId)
        .not("sent_at", "is", null)
        .is("supports_report_id", null)
        .maybeSingle<{ id: string }>()
    : { data: null };
  const address = spot && spot !== label ? `${spot}, ${label}` : label;

  const { data: report, error } = await admin
    .from("reports")
    .insert({
      author_id: user?.id ?? null,
      category,
      description: text,
      address,
      location: `SRID=4326;POINT(${point.longitude} ${point.latitude})`,
      institution: recipients(category)
        .map((institution) => institution.name)
        .join(", "),
      has_photo: Boolean(photo),
      supports_report_id: supported?.id ?? null,
    })
    .select("id")
    .single<{ id: string }>();
  if (error || !report) {
    console.error("Sesizarea nu a putut fi salvată:", error?.message);
    return fail(500);
  }
  // Orice pas ratat de aici încolo șterge tot: rândul (cu numărul lui) și pozele.
  const undo = async () => {
    await admin.storage
      .from(REPORT_PHOTOS_BUCKET)
      .remove([photoPath(report.id, "principala"), photoPath(report.id, "context")]);
    await admin.from("reports").delete().eq("id", report.id);
  };

  const { error: detailsError } = await admin.from("report_details").insert({
    report_id: report.id,
    petitioner_name: `${first} ${last}`,
    category_source: source,
    ai_category: aiCategory,
    checks,
    short_description: shortDescription,
    text_author: textAuthor,
    original_text: originalText,
    category_ms: duration("category_ms", 600_000),
    text_ms: duration("text_ms", 600_000),
    create_ms: duration("create_ms", 86_400_000),
  });
  if (detailsError) {
    console.error("Detaliile sesizării nu au putut fi salvate:", detailsError.message);
    await undo();
    return fail(500);
  }

  const code = newCode();
  const { data: link } = await admin
    .from("report_links")
    .insert({
      report_id: report.id,
      pin: newPin(),
      code,
      ip_hash: ipHash,
      device_hash: device,
      photo_type: photo?.type ?? null,
      context_type: context?.type ?? null,
    })
    .select("number, pin")
    .single<{ number: number; pin: string }>();
  if (!link) {
    await undo();
    return fail(500);
  }

  const uploads = await Promise.all(
    [
      ...(photo ? [{ kind: "principala" as const, file: photo }] : []),
      ...(context ? [{ kind: "context" as const, file: context }] : []),
    ].map(({ kind, file }) =>
      admin.storage
        .from(REPORT_PHOTOS_BUCKET)
        .upload(photoPath(report.id, kind), file.bytes, { contentType: file.type }),
    ),
  );
  if (uploads.some((upload) => upload.error)) {
    console.error("Pozele sesizării nu au putut fi salvate.");
    await undo();
    return fail(500);
  }

  // Conectat: și sesizările făcute înainte pe acest dispozitiv, fără cont, intră în cont.
  if (user) await claimDeviceReports(user.id);

  // Echipa află de sesizare ca ciornă; confirmarea vine cu copia din BCC.
  after(() => notifyTeam(admin, report.id, "draft"));
  return NextResponse.json(
    {
      ok: true,
      reference: formatReference(link.number, link.pin),
      code,
      token: ownerToken(report.id),
      address,
      photos: Boolean(photo),
    },
    { headers: NO_STORE },
  );
}
