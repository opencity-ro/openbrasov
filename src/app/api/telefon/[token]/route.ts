import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { fingerprint } from "@/lib/auth/login-code";
import { PHONE_PHOTO_EVENT, phoneChannel, type PhonePhotoMessage } from "@/lib/report/phone";
import { phoneLinkKey, readPhoneLink } from "@/lib/report/phone-link";
import { MAX_PHOTOS } from "@/lib/report/photo";
import { requestIp } from "@/lib/server/request-ip";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Pozele de pe telefon. POST: telefonul încarcă o poză deja pregătită (micșorată,
 * fără date sensibile) și serverul anunță calculatorul. GET: calculatorul ia
 * poza o singură dată; după asta ea nu mai există la noi. DELETE: poza care nu
 * mai intră în sesizare se șterge și lasă locul liber.
 */

const BUCKET = "poze-telefon";
/** O poză pregătită are câteva sute de KB; limita lasă loc și pentru JPEG. */
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_SIDE = 4096;
const PER_IP_PER_HOUR = 20;
/** Cât stă o poză pe care calculatorul n-a luat-o. */
const KEEP_MINUTES = 15;
/** Cât mai poate lua calculatorul o poză după ce linkul a expirat. */
const TAKE_GRACE_MS = 5 * 60_000;

const TYPES = { "image/webp": "webp", "image/jpeg": "jpg" } as const;
type PhotoType = keyof typeof TYPES;

const NO_STORE = { "Cache-Control": "private, no-store" };
const fail = (status: number) => NextResponse.json({ ok: false }, { status, headers: NO_STORE });

type Params = { params: Promise<{ token: string }> };

/** Primii octeți ai fișierului spun ce e, oricum s-ar numi și orice tip ar declara. */
function isReally(type: PhotoType, bytes: Uint8Array): boolean {
  if (type === "image/jpeg") return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  return text(0, 4) === "RIFF" && text(8, 12) === "WEBP";
}

function side(value: FormDataEntryValue | null): number | null {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= MAX_SIDE ? number : null;
}

function location(form: FormData): PhonePhotoMessage["location"] {
  const latitude = Number(form.get("latitude"));
  const longitude = Number(form.get("longitude"));
  if (!form.get("latitude") || !form.get("longitude")) return null;
  if (!(Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180)) return null;
  return { latitude, longitude };
}

/** Curățenie: pozele pe care calculatorul nu le-a mai luat și evidența mai veche de o oră. */
async function sweep(admin: SupabaseClient) {
  const { data } = await admin.storage
    .from(BUCKET)
    .list("", { limit: 100, sortBy: { column: "created_at", order: "asc" } });
  const cutoff = Date.now() - KEEP_MINUTES * 60_000;
  const stale = (data ?? [])
    .filter((file) => file.created_at && new Date(file.created_at).getTime() < cutoff)
    .map((file) => file.name);
  if (stale.length > 0) await admin.storage.from(BUCKET).remove(stale);
  await admin
    .from("phone_photo_uploads")
    .delete()
    .lt("created_at", new Date(Date.now() - 3600_000).toISOString());
}

export async function POST(request: NextRequest, { params }: Params) {
  const link = readPhoneLink((await params).token);
  if (!link) return fail(410);

  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo");
  if (!form || !(photo instanceof File) || photo.size === 0 || photo.size > MAX_BYTES) {
    return fail(400);
  }
  const type = photo.type as PhotoType;
  const width = side(form.get("width"));
  const height = side(form.get("height"));
  if (!(type in TYPES) || !width || !height) return fail(400);
  const bytes = new Uint8Array(await photo.arrayBuffer());
  if (!isReally(type, bytes)) return fail(400);

  const admin = createAdminClient();
  const ipHash = fingerprint("ip", (await requestIp()) ?? "necunoscut");
  const { count } = await admin
    .from("phone_photo_uploads")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .gte("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= PER_IP_PER_HOUR) return fail(429);

  // Locul pe link se ia înainte de orice altceva: rândul nou primește un număr
  // crescător, deci din două poze trimise deodată trece doar cea care a ajuns prima.
  const linkHash = phoneLinkKey(link.id);
  const { data: row } = await admin
    .from("phone_photo_uploads")
    .insert({ ip_hash: ipHash, link_hash: linkHash })
    .select("id")
    .single<{ id: number }>();
  if (!row) return fail(500);
  // Poza care nu ajunge pe calculator nu ține locul ocupat.
  const release = () => admin.from("phone_photo_uploads").delete().eq("id", row.id);

  const { count: before } = await admin
    .from("phone_photo_uploads")
    .select("id", { count: "exact", head: true })
    .eq("link_hash", linkHash)
    .lte("id", row.id);
  if ((before ?? 0) > MAX_PHOTOS) {
    await release();
    return fail(409);
  }
  await sweep(admin).catch(() => {});

  const name = `${link.id}-${randomUUID()}.${TYPES[type]}`;
  const { error } = await admin.storage.from(BUCKET).upload(name, bytes, { contentType: type });
  if (error) {
    console.error("Poza de pe telefon nu a putut fi salvată:", error.message);
    await release();
    return fail(500);
  }

  const message: PhonePhotoMessage = { name, width, height, location: location(form) };
  const channel = admin.channel(phoneChannel(link.id));
  const sent = await channel.httpSend(PHONE_PHOTO_EVENT, message);
  await admin.removeChannel(channel);
  if (!sent.success) {
    console.error("Calculatorul nu a putut fi anunțat:", sent.error);
    await admin.storage.from(BUCKET).remove([name]);
    await release();
    return fail(502);
  }
  // Numele îl folosește telefonul ca să recunoască răspunsul calculatorului.
  return NextResponse.json({ ok: true, name }, { headers: NO_STORE });
}

/** Linkul și numele pozei cerute, dacă poza ține de link. */
async function photoOf(request: NextRequest, { params }: Params) {
  const link = readPhoneLink((await params).token, TAKE_GRACE_MS);
  const name = request.nextUrl.searchParams.get("poza") ?? "";
  if (!link || !name.startsWith(`${link.id}-`) || !/^[\w-]+\.(webp|jpg)$/.test(name)) {
    return null;
  }
  return { link, name };
}

export async function GET(request: NextRequest, context: Params) {
  const photo = await photoOf(request, context);
  if (!photo) return fail(404);

  const admin = createAdminClient();
  const { data } = await admin.storage.from(BUCKET).download(photo.name);
  if (!data) return fail(404);
  await admin.storage.from(BUCKET).remove([photo.name]);
  return new NextResponse(data, { headers: { ...NO_STORE, "Content-Type": data.type } });
}

/**
 * Poza care nu intră în sesizare (calculatorul n-a mai avut loc sau n-a
 * răspuns): se șterge și își eliberează locul de pe link, ca să poată pleca alta.
 */
export async function DELETE(request: NextRequest, context: Params) {
  const photo = await photoOf(request, context);
  if (!photo) return fail(404);

  const admin = createAdminClient();
  const { data } = await admin.storage.from(BUCKET).remove([photo.name]);
  // Locul se eliberează doar pentru o poză care chiar mai era la noi.
  if (data && data.length > 0) {
    const { data: row } = await admin
      .from("phone_photo_uploads")
      .select("id")
      .eq("link_hash", phoneLinkKey(photo.link.id))
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle<{ id: number }>();
    if (row) await admin.from("phone_photo_uploads").delete().eq("id", row.id);
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
